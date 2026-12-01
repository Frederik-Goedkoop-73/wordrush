/**
 * Full round lifecycle through the real stores, engine, progression and
 * persistence layers (only device services are faked):
 * boot -> prepare board -> play words -> timer expiry -> rewards -> save ->
 * "restart" the app -> progress is still there -> replay.
 */
import { configureServices, services } from '../../src/services';
import { NullAudioService } from '../../src/services/audioService';
import { HapticService, nullHapticDriver } from '../../src/services/hapticService';
import { MemoryStore, SaveRepository } from '../../src/services/storageService';
import { useGameStore } from '../../src/store/gameStore';
import { usePlayerStore } from '../../src/store/playerStore';
import { bindSettingsToServices } from '../../src/store/settingsStore';

const store = new MemoryStore();

function bootServices() {
  configureServices({
    audio: new NullAudioService(),
    haptics: new HapticService(nullHapticDriver),
    saves: new SaveRepository(store),
  });
}

function playableWords() {
  const s = useGameStore.getState().session!;
  return Array.from(s.solution.entries()).sort((a, b) => b[0].length - a[0].length);
}

describe('complete game lifecycle', () => {
  beforeAll(async () => {
    bootServices();
    await usePlayerStore.getState().init();
  });

  it('plays a Classic round from start to rewards', async () => {
    useGameStore.getState().prepareNextBoard('LIFECYCLE-1');
    const s0 = useGameStore.getState().startGame('classic');
    expect(s0.status).toBe('playing');
    expect(s0.board.seed).toBe('LIFECYCLE-1');

    const words = playableWords();
    expect(words.length).toBeGreaterThan(20);
    const [first, second, third] = words;

    // Accepted word
    let ev = useGameStore.getState().submit(first![1]);
    expect(ev.type).toBe('accepted');
    // Duplicate (no penalty)
    ev = useGameStore.getState().submit(first![1]);
    expect(ev.type).toBe('duplicate');
    // Two more within the combo window
    useGameStore.getState().tick(500);
    useGameStore.getState().submit(second![1]);
    useGameStore.getState().tick(500);
    ev = useGameStore.getState().submit(third![1]);
    expect(ev).toMatchObject({ type: 'accepted', comboCount: 3 });
    // Invalid path never interrupts play
    ev = useGameStore.getState().submit([0, 15]);
    expect(ev.type).toBe('rejected');
    expect(useGameStore.getState().session!.status).toBe('playing');

    // Pause (app backgrounded): clock frozen
    useGameStore.getState().pause();
    useGameStore.getState().tick(60_000);
    expect(useGameStore.getState().session!.elapsedMs).toBe(1000);
    useGameStore.getState().resume();

    // Run the clock out in timer-sized steps
    for (let i = 0; i < 1000 && useGameStore.getState().session!.status === 'playing'; i++) {
      useGameStore.getState().tick(100);
    }
    expect(useGameStore.getState().session!.status).toBe('finished');

    const summary = useGameStore.getState().finish()!;
    expect(summary.wordsFound).toBe(3);
    const rewards = usePlayerStore.getState().applyRoundResult(summary);
    useGameStore.getState().setRewards(rewards);
    expect(rewards.xpEarned).toBeGreaterThan(0);
    expect(rewards.totalCoins).toBeGreaterThan(0);
    expect(rewards.newAchievements.map((a) => a.id)).toContain('ach.first_word');
    expect(rewards.isPersonalBest).toBe(true);

    // Applying the same round twice must not pay twice
    const again = usePlayerStore.getState().applyRoundResult(summary);
    expect(again.alreadyApplied).toBe(true);

    const p = usePlayerStore.getState().save.profile;
    expect(p.stats.totalGamesPlayed).toBe(1);
    expect(p.stats.bestScores.classic).toBe(summary.score);
  });

  it('progress survives an app restart', async () => {
    await usePlayerStore.getState().init(); // ensure pending writes are queued
    const before = usePlayerStore.getState().save.profile;
    // Simulate a cold start: new repository instance over the same storage.
    const reloaded = await new SaveRepository(store).load();
    expect(reloaded.source).toBe('primary');
    expect(reloaded.data.profile.coins).toBe(before.coins);
    expect(reloaded.data.profile.stats.totalGamesPlayed).toBe(1);
    expect(reloaded.data.profile.achievements['ach.first_word']).toBeDefined();
  });

  it('replays immediately with a prepared board', () => {
    const prepared = useGameStore.getState().prepareNextBoard('LIFECYCLE-2');
    const s = useGameStore.getState().startGame('blitz');
    expect(s.board).toBe(prepared.board);
    expect(s.durationMs).toBe(30_000);
    expect(useGameStore.getState().prepared).toBeNull();
  });

  it('shop purchase, equip and persistence', async () => {
    usePlayerStore.getState().debug.addCoins(1000);
    const res = usePlayerStore.getState().purchase('theme.aurora');
    expect(res.ok).toBe(true);
    usePlayerStore.getState().equip('theme.aurora');
    await configureServicesFlush();
    const reloaded = await new SaveRepository(store).load();
    expect(reloaded.data.profile.equipped.theme).toBe('theme.aurora');
    const broke = usePlayerStore.getState().purchase('avatar.crown');
    expect(broke).toEqual({ ok: false, error: 'level_too_low' });
  });

  it('buys an upgrade once per tap and persists it', async () => {
    usePlayerStore.getState().debug.addCoins(500);
    const before = usePlayerStore.getState().save.profile.coins;
    const tier = usePlayerStore.getState().save.profile.upgrades.coinBoost;
    expect(usePlayerStore.getState().purchaseUpgrade('coinBoost', tier).ok).toBe(true);
    // A second tap rendered with the old tier is refused, not charged.
    expect(usePlayerStore.getState().purchaseUpgrade('coinBoost', tier)).toEqual({ ok: false, error: 'stale_tier' });
    expect(usePlayerStore.getState().save.profile.coins).toBe(before - 100);
    await configureServicesFlush();
    const reloaded = await new SaveRepository(store).load();
    expect(reloaded.data.profile.upgrades.coinBoost).toBe(tier + 1);
  });

  it('switches music when the equipped theme changes', () => {
    const audio = new NullAudioService();
    configureServices({ audio });
    const unbind = bindSettingsToServices();
    usePlayerStore.getState().equip('theme.midnight');
    usePlayerStore.getState().equip('theme.aurora');
    unbind();
    expect(audio.calls.filter((c) => c.startsWith('music:'))).toEqual([
      'music:aurora', // bound while Aurora was equipped
      'music:midnight',
      'music:aurora',
    ]);
  });

  it('reset progress requires an explicit call and keeps settings', async () => {
    usePlayerStore.getState().updateSettings({ music: false });
    await usePlayerStore.getState().resetProgress();
    const s = usePlayerStore.getState().save;
    expect(s.profile.coins).toBe(0);
    expect(s.profile.stats.totalGamesPlayed).toBe(0);
    expect(s.settings.music).toBe(false);
  });
});

async function configureServicesFlush() {
  await services().saves.flush();
}
