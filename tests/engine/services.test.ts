import { NullAudioService, PooledAudioService, type PlayerLike } from '../../src/services/audioService';
import { HAPTIC_PATTERNS, HapticService, type HapticDriver } from '../../src/services/hapticService';

function recordingDriver(failOn: string[] = []) {
  const calls: string[] = [];
  const make = (name: string) => async () => {
    calls.push(name);
    if (failOn.includes(name)) throw new Error('unsupported');
  };
  const driver: HapticDriver = {
    selection: make('selection'),
    impact: (s) => make(`impact:${s}`)(),
    notification: (s) => make(`notification:${s}`)(),
  };
  return { driver, calls };
}

describe('HapticService', () => {
  it('defines every required pattern', () => {
    for (const p of [
      'tileStart',
      'tileConnect',
      'backtrack',
      'valid',
      'invalid',
      'duplicate',
      'longWord',
      'combo',
      'achievement',
      'levelUp',
    ] as const) {
      expect(HAPTIC_PATTERNS[p].length).toBeGreaterThan(0);
    }
  });

  it('runs multi-step patterns with delays', () => {
    const { driver, calls } = recordingDriver();
    const scheduled: number[] = [];
    const h = new HapticService(
      driver,
      (fn, ms) => {
        scheduled.push(ms);
        fn();
      },
      () => 0,
    );
    h.trigger('valid');
    expect(calls).toEqual(['impact:medium', 'impact:light']);
    expect(scheduled).toEqual([70]);
  });

  it('does nothing when disabled', () => {
    const { driver, calls } = recordingDriver();
    const h = new HapticService(driver);
    h.enabled = false;
    h.trigger('levelUp');
    expect(calls).toEqual([]);
  });

  it('throttles selection ticks during very fast swipes', () => {
    const { driver, calls } = recordingDriver();
    let t = 0;
    const h = new HapticService(
      driver,
      (fn, ms) => setTimeout(fn, ms),
      () => t,
    );
    h.trigger('tileConnect');
    t = 5;
    h.trigger('tileConnect');
    t = 40;
    h.trigger('tileConnect');
    expect(calls.filter((c) => c === 'selection')).toHaveLength(2);
  });

  it('falls back gracefully when an effect is unsupported', async () => {
    const { driver, calls } = recordingDriver(['impact:soft']);
    let t = 0;
    const h = new HapticService(
      driver,
      (fn) => fn(),
      () => (t += 100),
    );
    h.trigger('backtrack');
    await new Promise((r) => setImmediate(r));
    expect(calls).toEqual(['impact:soft', 'impact:light']);
    calls.length = 0;
    h.trigger('duplicate'); // unrelated effect still works
    h.trigger('backtrack'); // now goes straight to fallback
    await new Promise((r) => setImmediate(r));
    expect(calls).toEqual(['impact:light', 'impact:light']);
  });
});

describe('PooledAudioService', () => {
  interface FakePlayer extends PlayerLike {
    asset: number;
    plays: number;
    pauses: number;
    removed: boolean;
    playing: boolean;
  }
  function fakeFactory(failAssets: number[] = []) {
    const created: FakePlayer[] = [];
    const factory = (asset: number): PlayerLike => {
      if (failAssets.includes(asset)) throw new Error('unsupported format');
      const rec: FakePlayer = {
        asset,
        plays: 0,
        pauses: 0,
        removed: false,
        playing: false,
        volume: 1,
        loop: false,
        play() {
          rec.plays++;
          rec.playing = true;
        },
        pause() {
          rec.pauses++;
          rec.playing = false;
        },
        seekTo: async () => undefined,
        remove() {
          rec.removed = true;
        },
      };
      created.push(rec);
      return rec;
    };
    return { created, factory };
  }
  /** Manual fade scheduler: tick() advances one fade step. */
  function manualScheduler() {
    let fn: (() => void) | null = null;
    return {
      every: (_ms: number, f: () => void) => {
        fn = f;
        return () => {
          fn = null;
        };
      },
      tick: (n = 1) => {
        for (let i = 0; i < n; i++) fn?.();
      },
      get running() {
        return fn !== null;
      },
    };
  }
  const assets = {
    effects: {
      backtrack: 1,
      valid: 2,
      longWord: 3,
      invalid: 4,
      duplicate: 5,
      combo: 6,
      achievement: 7,
      levelUp: 8,
      tick: 9,
      gameOver: 10,
      uiTap: 11,
      questComplete: 12,
      legendaryReveal: 13,
    },
    notes: [100, 101, 102],
    music: { midnight: 200, aurora: 201, broken: 202 },
    defaultMusic: 'midnight',
    volumes: { effects: 0.8, tiles: 0.5, music: 0.4 },
  };
  const musicOf = (created: FakePlayer[], asset: number) => created.filter((c) => c.asset === asset);

  it('preloads every effect player in init and creates none during play', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    const count = created.length;
    expect(count).toBe(13 + 3 * 2 + 1); // effects + note voices + one music track
    a.playTile(0);
    a.playTile(1);
    a.playTile(10); // clamps to highest note
    a.play('valid');
    expect(created.length).toBe(count);
    expect(
      created
        .filter((c) => c.plays > 0)
        .map((c) => c.asset)
        .sort(),
    ).toEqual([100, 101, 102, 2]);
  });

  it('is silent before init and when effects are disabled', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    a.play('valid');
    await a.init();
    a.setEffectsEnabled(false);
    a.play('valid');
    expect(created.every((c) => c.plays === 0)).toBe(true);
  });

  it('applies the effects volume independently of music', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    a.setEffectsVolume(0.5);
    a.setMusicVolume(0.25);
    expect(created.find((c) => c.asset === 2)!.volume).toBeCloseTo(0.4);
    expect(created.find((c) => c.asset === 100)!.volume).toBeCloseTo(0.25);
    expect(musicOf(created, 200)[0]!.volume).toBeCloseTo(0.1);
    a.setEffectsVolume(7); // clamped
    expect(created.find((c) => c.asset === 2)!.volume).toBeCloseTo(0.8);
  });

  it('plays looping music only when enabled and requested; pauses when backgrounded', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    const music = musicOf(created, 200)[0]!;
    expect(music.loop).toBe(true);
    expect(music.playing).toBe(false);
    a.setMusicRequested(true);
    expect(music.playing).toBe(true);
    a.setMusicRequested(false); // app backgrounded / interruption
    expect(music.playing).toBe(false);
    a.setMusicRequested(true); // foreground again
    expect(music.playing).toBe(true);
    a.setMusicEnabled(false);
    expect(music.playing).toBe(false);
  });

  it('keeps one track across screens: re-selecting the same theme does not restart it', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    a.setMusicRequested(true);
    a.setMusicTrack('midnight');
    a.setMusicTrack('midnight');
    expect(musicOf(created, 200)).toHaveLength(1);
    expect(musicOf(created, 200)[0]!.plays).toBe(1);
  });

  it('crossfades to a new theme track while music is playing', async () => {
    const { created, factory } = fakeFactory();
    const sched = manualScheduler();
    const a = new PooledAudioService(factory, assets, { scheduler: sched, crossfadeMs: 1000, fadeStepMs: 100 });
    await a.init();
    a.setMusicRequested(true);
    const oldTrack = musicOf(created, 200)[0]!;
    a.setMusicTrack('aurora');
    const newTrack = musicOf(created, 201)[0]!;
    expect(newTrack.playing).toBe(true);
    expect(newTrack.volume).toBe(0);
    sched.tick(5);
    expect(newTrack.volume).toBeCloseTo(0.2);
    expect(oldTrack.volume).toBeCloseTo(0.2);
    expect(oldTrack.removed).toBe(false);
    sched.tick(5);
    expect(newTrack.volume).toBeCloseTo(0.4);
    expect(oldTrack.removed).toBe(true);
    expect(sched.running).toBe(false);
    expect(a.currentTrackKey).toBe('aurora');
  });

  it('switches instantly (no fade) while music is off, and starts the new track on resume', async () => {
    const { created, factory } = fakeFactory();
    const sched = manualScheduler();
    const a = new PooledAudioService(factory, assets, { scheduler: sched });
    await a.init();
    a.setMusicTrack('aurora');
    expect(sched.running).toBe(false);
    expect(musicOf(created, 200)[0]!.removed).toBe(true);
    a.setMusicRequested(true);
    expect(musicOf(created, 201)[0]!.playing).toBe(true);
  });

  it('settles a crossfade immediately if the app is backgrounded mid-fade', async () => {
    const { created, factory } = fakeFactory();
    const sched = manualScheduler();
    const a = new PooledAudioService(factory, assets, { scheduler: sched });
    await a.init();
    a.setMusicRequested(true);
    a.setMusicTrack('aurora');
    sched.tick(2);
    a.setMusicRequested(false);
    expect(musicOf(created, 200)[0]!.removed).toBe(true);
    expect(musicOf(created, 201)[0]!.playing).toBe(false);
    expect(sched.running).toBe(false);
  });

  it('falls back to the default track for unknown keys and unsupported files', async () => {
    const { created, factory } = fakeFactory([202]);
    const a = new PooledAudioService(factory, assets);
    await a.init();
    a.setMusicRequested(true);
    a.setMusicTrack('aurora');
    a.setMusicTrack('does-not-exist');
    expect(a.currentTrackKey).toBe('midnight');
    a.setMusicTrack('broken'); // createAudioPlayer throws
    expect(a.currentTrackKey).toBe('midnight');
    expect(musicOf(created, 200).some((p) => p.playing)).toBe(true);
  });

  it('applies the selected track at init', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    a.setMusicTrack('aurora');
    await a.init();
    expect(musicOf(created, 201)).toHaveLength(1);
    expect(musicOf(created, 200)).toHaveLength(0);
  });

  it('never throws if audio init fails', async () => {
    const a = new PooledAudioService(() => {
      throw new Error('no audio');
    }, assets);
    await expect(a.init()).resolves.toBeUndefined();
    expect(() => a.play('valid')).not.toThrow();
    expect(() => a.setMusicTrack('aurora')).not.toThrow();
    expect(() => a.setMusicRequested(true)).not.toThrow();
  });

  it('null service records calls', () => {
    const n = new NullAudioService();
    n.playTile(2);
    n.play('invalid');
    n.setMusicTrack('aurora');
    expect(n.calls).toEqual(['tile:2', 'invalid', 'music:aurora']);
  });
});
