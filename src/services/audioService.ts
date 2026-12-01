/**
 * Central audio service. Two independent buses:
 *  - effects: preloaded pool (UI, gameplay, tile notes); play() only seeks
 *    and starts an existing player, so nothing loads during a gesture.
 *  - music: one looping track per theme, kept alive across rounds and
 *    screens, crossfaded when the theme changes.
 * Each bus has its own enable flag and volume. Every native call is
 * guarded: audio failures never break the game (it stays playable silent).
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
  /** 0..1 user volume for sound effects (multiplies the mix levels). */
  setEffectsVolume(volume: number): void;
  /** 0..1 user volume for music. */
  setMusicVolume(volume: number): void;
  /** Select the music track (theme music key). Crossfades if music is playing. */
  setMusicTrack(key: string): void;
  /** Music plays only while enabled AND requested (false while backgrounded). */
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

/** Timer seam so crossfades are testable with fake timers. */
export interface FadeScheduler {
  every(ms: number, fn: () => void): () => void;
}

export const intervalScheduler: FadeScheduler = {
  every(ms, fn) {
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  },
};

export interface AudioAssets {
  effects: Record<SoundEffect, number>;
  notes: readonly number[];
  /** Music tracks by key (theme `music` field). */
  music: Readonly<Record<string, number>>;
  /** Track used when a key is unknown or its file fails to load. */
  defaultMusic: string;
  /** Mix levels (0..1) before the user volume is applied. */
  volumes: { effects: number; tiles: number; music: number };
}

export interface AudioOptions {
  crossfadeMs?: number;
  fadeStepMs?: number;
  scheduler?: FadeScheduler;
  configureSession?: () => Promise<void>;
}

const log = createLogger('audio');

/** Two voices per tile note so quick repeats can overlap without cutting off. */
const VOICES_PER_NOTE = 2;

interface Track {
  key: string;
  asset: number;
  player: PlayerLike;
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);

export class PooledAudioService implements AudioService {
  private effects = new Map<SoundEffect, PlayerLike>();
  private notes: PlayerLike[][] = [];
  private noteCursor: number[] = [];
  private effectsEnabled = true;
  private effectsVolume = 1;
  private ready = false;

  private musicEnabled = true;
  private musicRequested = false;
  private musicVolume = 1;
  private desiredKey: string;
  private current: Track | null = null;
  /** Track fading out during a crossfade. */
  private outgoing: Track | null = null;
  private cancelFade: (() => void) | null = null;

  private readonly crossfadeMs: number;
  private readonly fadeStepMs: number;
  private readonly scheduler: FadeScheduler;
  private readonly configureSession: () => Promise<void>;

  constructor(
    private readonly factory: PlayerFactory,
    private readonly assets: AudioAssets,
    options: AudioOptions = {},
  ) {
    this.desiredKey = assets.defaultMusic;
    this.crossfadeMs = options.crossfadeMs ?? 1200;
    this.fadeStepMs = options.fadeStepMs ?? 50;
    this.scheduler = options.scheduler ?? intervalScheduler;
    this.configureSession = options.configureSession ?? (async () => undefined);
  }

  async init(): Promise<void> {
    if (this.ready) return;
    try {
      await this.configureSession();
    } catch (e) {
      log.warn('audio session setup failed; continuing', { error: String(e) });
    }
    try {
      for (const [name, asset] of Object.entries(this.assets.effects) as [SoundEffect, number][]) {
        this.effects.set(name, this.factory(asset));
      }
      this.notes = this.assets.notes.map((asset) => Array.from({ length: VOICES_PER_NOTE }, () => this.factory(asset)));
      this.noteCursor = this.notes.map(() => 0);
      this.applyEffectsVolume();
      this.ready = true;
      log.info('audio preloaded', { effects: this.effects.size, notes: this.notes.length });
    } catch (e) {
      // Effects must never break the game: stay silent.
      log.error('effects init failed; continuing without sound effects', { error: String(e) });
      this.effects.clear();
      this.notes = [];
      this.ready = true;
    }
    this.switchTrack(false);
  }

  // ------------------------------------------------------------- effects bus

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

  setEffectsVolume(volume: number): void {
    this.effectsVolume = clamp01(volume);
    this.applyEffectsVolume();
  }

  // --------------------------------------------------------------- music bus

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncMusic();
  }

  setMusicRequested(requested: boolean): void {
    this.musicRequested = requested;
    this.syncMusic();
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = clamp01(volume);
    if (!this.cancelFade && this.current) this.setVolume(this.current.player, this.musicTarget());
  }

  setMusicTrack(key: string): void {
    if (key === this.desiredKey && this.current) return;
    this.desiredKey = key;
    if (this.ready) this.switchTrack(this.isMusicAudible());
  }

  /** Current track key (after fallback), for diagnostics and tests. */
  get currentTrackKey(): string | null {
    return this.current?.key ?? null;
  }

  dispose(): void {
    this.finishFade();
    for (const p of this.effects.values()) this.safeRemove(p);
    for (const voices of this.notes) for (const p of voices) this.safeRemove(p);
    if (this.current) this.safeRemove(this.current.player);
    this.effects.clear();
    this.notes = [];
    this.current = null;
    this.ready = false;
  }

  // ----------------------------------------------------------------- private

  private musicTarget(): number {
    return this.assets.volumes.music * this.musicVolume;
  }

  private isMusicAudible(): boolean {
    return this.musicEnabled && this.musicRequested;
  }

  /** Resolve a key to an asset, falling back to the default track. */
  private resolve(key: string): { key: string; asset: number } | null {
    const asset = this.assets.music[key];
    if (asset !== undefined) return { key, asset };
    log.warn('unknown music track; using default', { key });
    const def = this.assets.music[this.assets.defaultMusic];
    return def === undefined ? null : { key: this.assets.defaultMusic, asset: def };
  }

  /** Create a looping player, falling back to the default track if the file cannot be opened. */
  private createTrack(key: string): Track | null {
    const r = this.resolve(key);
    if (!r) return null;
    try {
      const player = this.factory(r.asset);
      player.loop = true;
      return { ...r, player };
    } catch (e) {
      log.warn('music track failed to load', { key: r.key, error: String(e) });
      if (r.key === this.assets.defaultMusic) return null;
      return this.createTrack(this.assets.defaultMusic);
    }
  }

  private switchTrack(fade: boolean): void {
    const next = this.resolve(this.desiredKey);
    if (!next) return;
    if (this.current && this.current.asset === next.asset) return;
    const track = this.createTrack(this.desiredKey);
    if (!track) return;
    this.finishFade();
    const previous = this.current;
    this.current = track;
    if (!previous || !fade) {
      if (previous) this.safeRemove(previous.player);
      this.setVolume(track.player, this.musicTarget());
      this.syncMusic();
      return;
    }
    // Crossfade: new track rises from 0 while the old one falls to 0.
    this.outgoing = previous;
    const fromVolume = previous.player.volume;
    this.setVolume(track.player, 0);
    this.safeCall(() => track.player.play());
    const steps = Math.max(1, Math.round(this.crossfadeMs / this.fadeStepMs));
    let step = 0;
    this.cancelFade = this.scheduler.every(this.fadeStepMs, () => {
      step++;
      const t = Math.min(1, step / steps);
      this.setVolume(track.player, this.musicTarget() * t);
      if (this.outgoing) this.setVolume(this.outgoing.player, fromVolume * (1 - t));
      if (t >= 1) this.finishFade();
    });
  }

  /** Complete a running crossfade immediately (removes the outgoing track). */
  private finishFade(): void {
    if (this.cancelFade) {
      this.cancelFade();
      this.cancelFade = null;
    }
    if (this.outgoing) {
      this.safeCall(() => this.outgoing?.player.pause());
      this.safeRemove(this.outgoing.player);
      this.outgoing = null;
    }
    if (this.current) this.setVolume(this.current.player, this.musicTarget());
  }

  private syncMusic(): void {
    if (!this.current) return;
    if (this.isMusicAudible()) {
      this.safeCall(() => this.current?.player.play());
    } else {
      // Pausing mid-crossfade: settle on the new track so resume is clean.
      this.finishFade();
      this.safeCall(() => this.current?.player.pause());
    }
  }

  private applyEffectsVolume(): void {
    for (const p of this.effects.values()) this.setVolume(p, this.assets.volumes.effects * this.effectsVolume);
    for (const voices of this.notes)
      for (const p of voices) this.setVolume(p, this.assets.volumes.tiles * this.effectsVolume);
  }

  private setVolume(p: PlayerLike, v: number): void {
    this.safeCall(() => {
      p.volume = v;
    });
  }

  private safeCall(fn: () => void): void {
    try {
      fn();
    } catch (e) {
      log.warn('audio call failed', { error: String(e) });
    }
  }

  private safeRemove(p: PlayerLike): void {
    this.safeCall(() => p.remove());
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
  setEffectsVolume() {}
  setMusicVolume() {}
  setMusicTrack(key: string) {
    this.calls.push(`music:${key}`);
  }
  setMusicRequested() {}
  dispose() {}
}
