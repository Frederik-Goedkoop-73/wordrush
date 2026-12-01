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
  function fakeFactory() {
    const created: { asset: number; plays: number }[] = [];
    const factory = (asset: number): PlayerLike => {
      const rec = { asset, plays: 0 };
      created.push(rec);
      return {
        volume: 1,
        loop: false,
        play: () => {
          rec.plays++;
        },
        pause: () => undefined,
        seekTo: async () => undefined,
        remove: () => undefined,
      };
    };
    return { created, factory };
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
    },
    notes: [100, 101, 102],
    music: 200,
    volumes: { effects: 1, tiles: 1, music: 1 },
  };

  it('preloads every player in init and creates none during play', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    const count = created.length;
    expect(count).toBe(11 + 3 * 2 + 1);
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

  it('plays music only when enabled and requested', async () => {
    const { created, factory } = fakeFactory();
    const a = new PooledAudioService(factory, assets);
    await a.init();
    const music = created.find((c) => c.asset === 200)!;
    a.setMusicRequested(true);
    expect(music.plays).toBe(1);
    a.setMusicEnabled(false);
    a.setMusicRequested(true);
    expect(music.plays).toBe(1);
  });

  it('never throws if audio init fails', async () => {
    const a = new PooledAudioService(() => {
      throw new Error('no audio');
    }, assets);
    await expect(a.init()).resolves.toBeUndefined();
    expect(() => a.play('valid')).not.toThrow();
  });

  it('null service records calls', () => {
    const n = new NullAudioService();
    n.playTile(2);
    n.play('invalid');
    expect(n.calls).toEqual(['tile:2', 'invalid']);
  });
});
