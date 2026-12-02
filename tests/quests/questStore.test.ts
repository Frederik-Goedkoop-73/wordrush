/**
 * Quests through the real player store: round completion -> automatic
 * progress -> rewards -> persisted -> restart. Duplicate applications of the
 * same round never pay quest rewards twice.
 */
import { configureServices, services } from '../../src/services';
import { NullAudioService } from '../../src/services/audioService';
import { HapticService, nullHapticDriver } from '../../src/services/hapticService';
import { MemoryStore, SaveRepository } from '../../src/services/storageService';
import { usePlayerStore } from '../../src/store/playerStore';
import { round } from '../helpers/profiles';

const store = new MemoryStore();
const boot = () =>
  configureServices({
    audio: new NullAudioService(),
    haptics: new HapticService(nullHapticDriver),
    saves: new SaveRepository(store),
  });

describe('quests in the player store', () => {
  beforeAll(async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 1, 10), doNotFake: ['nextTick', 'setImmediate'] });
    boot();
    await usePlayerStore.getState().init();
  });
  afterAll(() => jest.useRealTimers());

  it('assigns quests on launch', () => {
    const q = usePlayerStore.getState().save.profile.quests;
    expect(q.daily!.periodKey).toBe('2026-12-01');
    expect(q.weekly!.periodKey).toBe('2026-11-30');
  });

  it('tracks a finished round automatically and pays quest rewards once', async () => {
    const big = round({
      sessionId: 'store-r1',
      wordsFound: 60,
      score: 30_000,
      bestCombo: 9,
      coinsFromWords: 150,
      wordLengths: Array(60).fill(7),
    });
    const res = usePlayerStore.getState().applyRoundResult(big);
    expect(res.quests.completed.length).toBeGreaterThan(0);
    const after = usePlayerStore.getState().save.profile;
    const again = usePlayerStore.getState().applyRoundResult(big);
    expect(again.alreadyApplied).toBe(true);
    expect(again.quests.completed).toEqual([]);
    expect(usePlayerStore.getState().save.profile).toBe(after);
    expect(usePlayerStore.getState().lastQuestOutcome?.roundId).toBe('store-r1');
  });

  it('survives an app restart with progress and ledger intact', async () => {
    const before = usePlayerStore.getState().save.profile.quests;
    await services().saves.flush();
    boot();
    await usePlayerStore.getState().init();
    expect(usePlayerStore.getState().save.profile.quests).toEqual(before);
  });

  it('rolls over at midnight on refresh (foreground / countdown)', () => {
    jest.setSystemTime(new Date(2026, 11, 2, 0, 0, 5));
    usePlayerStore.getState().refreshQuests();
    expect(usePlayerStore.getState().save.profile.quests.daily!.periodKey).toBe('2026-12-02');
    expect(usePlayerStore.getState().save.profile.quests.weekly!.periodKey).toBe('2026-11-30');
  });
});
