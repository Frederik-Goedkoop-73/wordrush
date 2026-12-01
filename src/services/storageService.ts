/**
 * Persistence of the single save document.
 *
 * Interrupted-write safety: every save writes an envelope
 * { checksum, payload } to the primary key and then to a backup key. A crash
 * mid-write can corrupt at most one copy; load() verifies the checksum and
 * falls back to the other copy, then to a fresh profile (never throws).
 * Writes are serialised through a promise chain so they cannot interleave.
 */
import { createLogger } from '../utils/logger';
import type { SaveData } from '../types/player';
import { createDefaultSave, migrateSave } from './migrationService';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const STORAGE_KEYS = {
  primary: 'wordrush:save',
  backup: 'wordrush:save:backup',
} as const;

interface Envelope {
  checksum: string;
  payload: string;
}

/** FNV-1a 32-bit; detects truncation/corruption, not tampering. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function encodeSave(data: SaveData): string {
  const payload = JSON.stringify(data);
  const env: Envelope = { checksum: checksum(payload), payload };
  return JSON.stringify(env);
}

/** Returns the parsed payload or null if missing/corrupt. */
export function decodeEnvelope(raw: string | null): unknown | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as Partial<Envelope>;
    if (typeof env.payload !== 'string' || typeof env.checksum !== 'string') return null;
    if (checksum(env.payload) !== env.checksum) return null;
    return JSON.parse(env.payload) as unknown;
  } catch {
    return null;
  }
}

export type LoadSource = 'primary' | 'backup' | 'new';

export interface LoadResult {
  data: SaveData;
  source: LoadSource;
  issues: string[];
}

const log = createLogger('storage');

export class SaveRepository {
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly store: KeyValueStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async load(): Promise<LoadResult> {
    const issues: string[] = [];
    for (const source of ['primary', 'backup'] as const) {
      let raw: string | null = null;
      try {
        raw = await this.store.getItem(STORAGE_KEYS[source]);
      } catch (e) {
        issues.push(`${source}: read failed (${String(e)})`);
        continue;
      }
      if (raw === null) continue;
      const parsed = decodeEnvelope(raw);
      if (parsed === null) {
        issues.push(`${source}: corrupt or truncated, ignored`);
        continue;
      }
      const migrated = migrateSave(parsed, this.now());
      if (!migrated.ok) {
        issues.push(`${source}: ${migrated.error}`);
        continue;
      }
      issues.push(...migrated.issues.map((i) => `${source}: ${i}`));
      if (issues.length) log.warn('loaded with issues', { issues });
      return { data: migrated.data, source, issues };
    }
    if (issues.length) log.warn('no usable save, starting fresh', { issues });
    return { data: createDefaultSave(this.now()), source: 'new', issues };
  }

  /** Queue a write. Resolves when this write (and earlier ones) finished. */
  save(data: SaveData): Promise<void> {
    const encoded = encodeSave(data);
    const run = async () => {
      try {
        await this.store.setItem(STORAGE_KEYS.primary, encoded);
        await this.store.setItem(STORAGE_KEYS.backup, encoded);
      } catch (e) {
        log.error('save failed', { error: String(e) });
      }
    };
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  /** Wait for pending writes (e.g. before the app is backgrounded). */
  flush(): Promise<void> {
    return this.chain;
  }

  async clear(): Promise<void> {
    await this.flush();
    await this.store.removeItem(STORAGE_KEYS.primary);
    await this.store.removeItem(STORAGE_KEYS.backup);
  }
}

/** In-memory store for tests and the debug screen's migration simulator. */
export class MemoryStore implements KeyValueStore {
  readonly data = new Map<string, string>();
  async getItem(key: string) {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  async setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  async removeItem(key: string) {
    this.data.delete(key);
  }
}
