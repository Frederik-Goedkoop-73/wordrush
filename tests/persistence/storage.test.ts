import { createDefaultSave } from '../../src/services/migrationService';
import {
  checksum,
  decodeEnvelope,
  encodeSave,
  MemoryStore,
  SaveRepository,
  STORAGE_KEYS,
} from '../../src/services/storageService';
import { NOW } from '../helpers/profiles';

function repo(store = new MemoryStore()) {
  return { store, repo: new SaveRepository(store, () => NOW) };
}

describe('SaveRepository', () => {
  it('creates a default profile on first launch', async () => {
    const { repo: r } = repo();
    const res = await r.load();
    expect(res.source).toBe('new');
    expect(res.data.profile.coins).toBe(0);
    expect(res.data.profile.unlockedItems).toContain('avatar.spark');
  });

  it('round-trips a save (survives restart)', async () => {
    const { store, repo: r } = repo();
    const save = createDefaultSave(NOW);
    save.profile.coins = 321;
    save.profile.achievements['ach.first_word'] = { unlockedAt: NOW.toISOString() };
    await r.save(save);
    const reloaded = await new SaveRepository(store, () => NOW).load();
    expect(reloaded.source).toBe('primary');
    expect(reloaded.data.profile.coins).toBe(321);
    expect(reloaded.data.profile.achievements['ach.first_word']).toBeDefined();
  });

  it('recovers from a corrupted primary copy using the backup', async () => {
    const { store, repo: r } = repo();
    const save = createDefaultSave(NOW);
    save.profile.coins = 77;
    await r.save(save);
    store.data.set(STORAGE_KEYS.primary, store.data.get(STORAGE_KEYS.primary)!.slice(0, 40)); // truncated write
    const res = await r.load();
    expect(res.source).toBe('backup');
    expect(res.data.profile.coins).toBe(77);
    expect(res.issues.join(' ')).toMatch(/primary: corrupt/);
  });

  it('starts fresh (never crashes) when both copies are garbage', async () => {
    const { store, repo: r } = repo();
    store.data.set(STORAGE_KEYS.primary, '{not json');
    store.data.set(STORAGE_KEYS.backup, JSON.stringify({ checksum: 'bad', payload: '{}' }));
    const res = await r.load();
    expect(res.source).toBe('new');
    expect(res.issues).toHaveLength(2);
  });

  it('simulates an interrupted write: crash between primary and backup', async () => {
    const store = new MemoryStore();
    const r = new SaveRepository(store, () => NOW);
    const v1 = createDefaultSave(NOW);
    v1.profile.coins = 10;
    await r.save(v1);
    // Second save: primary write is cut off half-way, backup never written.
    const v2 = { ...v1, profile: { ...v1.profile, coins: 20 } };
    const encoded = encodeSave(v2);
    store.data.set(STORAGE_KEYS.primary, encoded.slice(0, encoded.length / 2));
    const res = await r.load();
    expect(res.data.profile.coins).toBe(10); // last complete save
  });

  it('serialises concurrent writes in order', async () => {
    const { store, repo: r } = repo();
    const a = createDefaultSave(NOW);
    const writes = [1, 2, 3, 4, 5].map((c) => r.save({ ...a, profile: { ...a.profile, coins: c } }));
    await Promise.all(writes);
    const res = await new SaveRepository(store, () => NOW).load();
    expect(res.data.profile.coins).toBe(5);
  });

  it('survives storage read errors', async () => {
    const failing = {
      getItem: async () => {
        throw new Error('disk');
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };
    const res = await new SaveRepository(failing, () => NOW).load();
    expect(res.source).toBe('new');
  });

  it('checksum detects modification', () => {
    expect(checksum('abc')).not.toBe(checksum('abd'));
    expect(decodeEnvelope(JSON.stringify({ checksum: checksum('{"a":1}'), payload: '{"a":2}' }))).toBeNull();
  });

  it('clear removes both copies', async () => {
    const { store, repo: r } = repo();
    await r.save(createDefaultSave(NOW));
    await r.clear();
    expect(store.data.size).toBe(0);
  });
});
