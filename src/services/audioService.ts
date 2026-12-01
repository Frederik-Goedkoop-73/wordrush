/**
 * Sound playback behind an interface. All players are created once in
 * init() (preloaded); play() only seeks and starts an existing player, so no
 * file is ever loaded during a gesture.
 */
import { createLogger } from '../utils/logger';
import type { SoundEffect } from './audioAssets';

export type { SoundEffect } from './audioAssets';

export interface AudioService {
  init(): Promise<void>;
  /** Pitched note for the n-th selected tile (0-based). */
  playTile(step: number): void;
  play(effect: SoundEffect): void;
  setEffectsEnabled(enabled: boolean): void;
  setMusicEnabled(enabled: boolean): void;
  /** Music plays only while enabled AND requested (e.g. not during results). */
  setMusicRequested(requested: boolean): void;
  dispose(): void;
}

/** Minimal player surface (matches expo-audio's AudioPlayer). */
export interface PlayerLike {
  volume: number;
  loop: boolean;
  play(): void;
  pause(): void;
  seekTo(seconds: number): Promise<void>;
  remove(): void;
}

export type PlayerFactory = (asset: number) => PlayerLike;

const log = createLogger('audio');

/** Two voices per tile note so quick repeats can overlap without cutting off. */
const VOICES_PER_NOTE = 2;

export class PooledAudioService implements AudioService {
  private effects = new Map<SoundEffect, PlayerLike>();
  private notes: PlayerLike[][] = [];
  private noteCursor: number[] = [];
  private music: PlayerLike | null = null;
  private effectsEnabled = true;
  private musicEnabled = true;
  private musicRequested = false;
  private ready = false;

  constructor(
    private readonly factory: PlayerFactory,
    private readonly assets: {
      effects: Record<SoundEffect, number>;
      notes: readonly number[];
      music: number;
      volumes: { effects: number; tiles: number; music: number };
    },
    private readonly configureSession: () => Promise<void> = async () => undefined,
  ) {}

  async init(): Promise<void> {
    if (this.ready) return;
    try {
      await this.configureSession();
      for (const [name, asset] of Object.entries(this.assets.effects) as [SoundEffect, number][]) {
        const p = this.factory(asset);
        p.volume = this.assets.volumes.effects;
        this.effects.set(name, p);
      }
      this.notes = this.assets.notes.map((asset) =>
        Array.from({ length: VOICES_PER_NOTE }, () => {
          const p = this.factory(asset);
          p.volume = this.assets.volumes.tiles;
          return p;
        }),
      );
      this.noteCursor = this.notes.map(() => 0);
      const m = this.factory(this.assets.music);
      m.loop = true;
      m.volume = this.assets.volumes.music;
      this.music = m;
      this.ready = true;
      this.syncMusic();
      log.info('audio preloaded', { effects: this.effects.size, notes: this.notes.length });
    } catch (e) {
      // Audio must never break the game: stay silent.
      log.error('audio init failed; continuing without sound', { error: String(e) });
    }
  }

  playTile(step: number): void {
    if (!this.ready || !this.effectsEnabled || this.notes.length === 0) return;
    const idx = Math.max(0, Math.min(step, this.notes.length - 1));
    const voices = this.notes[idx] as PlayerLike[];
    const cursor = this.noteCursor[idx] as number;
    this.noteCursor[idx] = (cursor + 1) % voices.length;
    this.restart(voices[cursor] as PlayerLike);
  }

  play(effect: SoundEffect): void {
    if (!this.ready || !this.effectsEnabled) return;
    const p = this.effects.get(effect);
    if (p) this.restart(p);
  }

  setEffectsEnabled(enabled: boolean): void {
    this.effectsEnabled = enabled;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncMusic();
  }

  setMusicRequested(requested: boolean): void {
    this.musicRequested = requested;
    this.syncMusic();
  }

  dispose(): void {
    for (const p of this.effects.values()) p.remove();
    for (const voices of this.notes) for (const p of voices) p.remove();
    this.music?.remove();
    this.effects.clear();
    this.notes = [];
    this.music = null;
    this.ready = false;
  }

  private syncMusic(): void {
    if (!this.music) return;
    try {
      if (this.musicEnabled && this.musicRequested) this.music.play();
      else this.music.pause();
    } catch (e) {
      log.warn('music toggle failed', { error: String(e) });
    }
  }

  private restart(p: PlayerLike): void {
    try {
      void p.seekTo(0).catch(() => undefined);
      p.play();
    } catch (e) {
      log.warn('play failed', { error: String(e) });
    }
  }
}

/** Silent implementation for tests and unsupported platforms. */
export class NullAudioService implements AudioService {
  readonly calls: string[] = [];
  async init() {}
  playTile(step: number) {
    this.calls.push(`tile:${step}`);
  }
  play(effect: SoundEffect) {
    this.calls.push(effect);
  }
  setEffectsEnabled() {}
  setMusicEnabled() {}
  setMusicRequested() {}
  dispose() {}
}
