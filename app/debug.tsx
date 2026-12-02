/**
 * Developer-only tools. Unreachable in production: the route redirects home
 * when __DEV__ is false and no UI links to it outside development builds.
 */
import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { ACHIEVEMENTS } from '../src/config/achievementConfig';
import { explainWord } from '../src/dictionary/dictionaryMetadata';
import { loadBundledDictionary } from '../src/dictionary/dictionaryService';
import { generateBoard, parseBoard, rateBoard, type GeneratedBoard } from '../src/engine/boardGenerator';
import { solutionWords, solveBoard } from '../src/engine/boardSolver';
import { randomSeed } from '../src/engine/seededRandom';
import type { GameMode } from '../src/engine/types';
import { services } from '../src/services';
import { HAPTIC_PATTERNS, type HapticPattern } from '../src/services/hapticService';
import { EFFECT_ASSETS, type SoundEffect } from '../src/services/audioAssets';
import { checksum, MemoryStore, SaveRepository, STORAGE_KEYS } from '../src/services/storageService';
import { useGameStore } from '../src/store/gameStore';
import { usePlayerStore } from '../src/store/playerStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { debugFlags } from '../src/utils/debugFlags';
import { getLogLevel, setLogLevel, type LogLevel } from '../src/utils/logger';
import { perfMetrics } from '../src/utils/perfMetrics';
import { isValidBoardLayout } from '../src/utils/validation';

/** Predefined boards for reproducing specific situations. */
const TEST_BOARDS: { name: string; layout: string }[] = [
  { name: 'Spec words (CAT/RUN/STAR...)', layout: 'CATS/RUNE/STAR/HOWD' },
  { name: 'Qu tile', layout: 'QUIT/EASR/NTLO/SDEP' },
  { name: 'Long words', layout: 'BEAU/TIFL/ULNE/SSGO' },
  { name: 'Very few words', layout: 'XZQJ/VKWY/FBXZ/JQVK' },
];

export default function Debug() {
  if (!__DEV__) return <Redirect href="/" />;
  return <DebugTools />;
}

function DebugTools() {
  const dict = loadBundledDictionary();
  const [seed, setSeed] = useState('DEBUG-0001');
  const [layout, setLayout] = useState('');
  const [gen, setGen] = useState<GeneratedBoard | null>(null);
  const [word, setWord] = useState('');
  const [hitboxes, setHitboxes] = useState(debugFlags.showHitboxes);
  const [inspector, setInspector] = useState(debugFlags.showPathInspector);
  const [migration, setMigration] = useState<string>('');
  const [bench, setBench] = useState<string>('');
  const [logLevel, setLevel] = useState<LogLevel>(getLogLevel());
  const session = useGameStore((s) => s.session);
  const lastGenMs = useGameStore((s) => s.lastGenerationMs);
  const save = usePlayerStore((s) => s.save);
  const explanation = useMemo(() => (word.trim() ? explainWord(word, dict) : null), [word, dict]);

  const play = (g: GeneratedBoard, mode: GameMode = 'zen') => {
    useGameStore.getState().startGame(mode, { generated: g });
    router.push('/game');
  };

  const loadLayout = (l: string) => {
    const board = parseBoard(l);
    const solution = solveBoard(board, dict.trie);
    setGen({ board, solution, quality: rateBoard(solution, dict), attempts: 1, elapsedMs: 0 });
  };

  const simulateMigration = async () => {
    const store = new MemoryStore();
    const legacy = { coins: 120, xp: 340, bestScore: 2500, wordsFound: 77, gamesPlayed: 9 };
    const payload = JSON.stringify(legacy);
    // Write a v0 save with a valid envelope, then a corrupt primary to also exercise recovery.
    await store.setItem(STORAGE_KEYS.backup, JSON.stringify({ checksum: checksum(payload), payload }));
    await store.setItem(STORAGE_KEYS.primary, '{"checksum":"00000000","payload":"{trunc');
    const res = await new SaveRepository(store).load();
    setMigration(
      `source: ${res.source}\nissues:\n  ${res.issues.join('\n  ')}\nresult: coins ${res.data.profile.coins}, xp ${res.data.profile.xp}, classic best ${res.data.profile.stats.bestScores.classic}`,
    );
  };

  const runBenchmark = () => {
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) generateBoard(`bench-${i}`, dict);
    const t1 = performance.now();
    setBench(`50 boards generated in ${(t1 - t0).toFixed(0)} ms (${((t1 - t0) / 50).toFixed(1)} ms avg)`);
  };

  return (
    <Screen scroll style={styles.screen}>
      <Header title="Debug" />

      <Section title="Board by seed">
        <View style={styles.row}>
          <TextInput
            value={seed}
            onChangeText={setSeed}
            autoCapitalize="characters"
            style={styles.input}
            accessibilityLabel="Seed"
          />
          <Button label="Generate" variant="secondary" onPress={() => setGen(generateBoard(seed.trim(), dict))} />
        </View>
        <Button label="Random seed" variant="ghost" onPress={() => setSeed(randomSeed())} />
      </Section>

      <Section title="Predefined / custom board">
        {TEST_BOARDS.map((b) => (
          <Button key={b.name} label={b.name} variant="ghost" onPress={() => loadLayout(b.layout)} />
        ))}
        <View style={styles.row}>
          <TextInput
            value={layout}
            onChangeText={setLayout}
            placeholder="ABCD/EFGH/IJKL/MNOP"
            placeholderTextColor={colors.textSubtle}
            autoCapitalize="characters"
            style={styles.input}
            accessibilityLabel="Board layout"
          />
          <Button
            label="Load"
            variant="secondary"
            disabled={!isValidBoardLayout(layout)}
            onPress={() => loadLayout(layout)}
          />
        </View>
      </Section>

      {gen && (
        <Section title={`Board ${gen.board.seed}`}>
          <Mono>
            {[0, 1, 2, 3]
              .map((r) =>
                gen.board.tiles
                  .slice(r * 4, r * 4 + 4)
                  .map((t) => (t === 'QU' ? 'Qu' : t).padEnd(3))
                  .join(''),
              )
              .join('\n')}
          </Mono>
          <Mono>
            {`words ${gen.quality.totalWords} (common ${gen.quality.commonWords}, 5+ ${gen.quality.longCommonWords})\nlongest ${gen.quality.longestWord}  max score ${gen.quality.maxPossibleScore}\npassed ${gen.quality.passed}  attempts ${gen.attempts}  ${gen.elapsedMs.toFixed(1)} ms`}
          </Mono>
          <ScrollView style={styles.words} nestedScrollEnabled>
            <Text style={[typography.body, { color: colors.text, fontSize: 13 }]}>
              {solutionWords(gen.solution)
                .map((w) => `${w}${dict.tierOf(w) === 'extended' ? '*' : ''}`)
                .join('  ')}
            </Text>
          </ScrollView>
          <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>* = extended tier</Text>
          <View style={styles.row}>
            <Button label="Play (Zen)" onPress={() => play(gen, 'zen')} />
            <Button label="Play (Classic)" variant="secondary" onPress={() => play(gen, 'classic')} />
          </View>
        </Section>
      )}

      <Section title="Dictionary check">
        <TextInput
          value={word}
          onChangeText={setWord}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="type a word"
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
          accessibilityLabel="Word to check"
        />
        {explanation && (
          <Text style={[typography.body, { color: explanation.accepted ? colors.accent : colors.danger }]}>
            {explanation.accepted ? 'Accepted' : 'Rejected'}: {explanation.reason}
          </Text>
        )}
      </Section>

      <Section title="Gameplay overlays">
        <Flag
          label="Show tile hitboxes"
          value={hitboxes}
          onChange={(v) => {
            debugFlags.showHitboxes = v;
            setHitboxes(v);
          }}
        />
        <Flag
          label="Selection path inspector"
          value={inspector}
          onChange={(v) => {
            debugFlags.showPathInspector = v;
            setInspector(v);
          }}
        />
      </Section>

      <Section title="Game state">
        <Mono>
          {session
            ? JSON.stringify(
                {
                  id: session.id,
                  mode: session.mode,
                  status: session.status,
                  seed: session.board.seed,
                  elapsedMs: Math.round(session.elapsedMs),
                  score: session.score,
                  coins: session.coins,
                  found: session.found.length,
                  combo: session.combo,
                  bestCombo: session.bestCombo,
                  invalid: session.invalidCount,
                  duplicate: session.duplicateCount,
                },
                null,
                1,
              )
            : 'No active session'}
        </Mono>
      </Section>

      <Section title="Player">
        <Mono>{`coins ${save.profile.coins}  xp ${save.profile.xp}  achievements ${Object.keys(save.profile.achievements).length}  items ${save.profile.unlockedItems.length}`}</Mono>
        <View style={styles.wrap}>
          <Button
            label="+500 coins"
            variant="secondary"
            onPress={() => usePlayerStore.getState().debug.addCoins(500)}
          />
          <Button label="+1000 XP" variant="secondary" onPress={() => usePlayerStore.getState().debug.addXp(1000)} />
        </View>
        <Text style={[typography.label, { color: colors.textMuted }]}>Trigger achievement</Text>
        <View style={styles.wrap}>
          {ACHIEVEMENTS.map((a) => (
            <Button
              key={a.id}
              label={a.title}
              variant="ghost"
              disabled={!!save.profile.achievements[a.id]}
              onPress={() => usePlayerStore.getState().debug.unlockAchievement(a.id)}
            />
          ))}
        </View>
        <Button
          label="Reset local test data"
          variant="danger"
          onPress={() => void usePlayerStore.getState().resetProgress()}
        />
      </Section>

      <Section title="Quests">
        <Text style={[typography.body, { color: colors.textMuted }]}>
          Daily {save.profile.quests.daily?.periodKey ?? '—'} · Weekly {save.profile.quests.weekly?.periodKey ?? '—'} ·
          completed {save.profile.quests.stats.completed} (Legendary {save.profile.quests.stats.legendaryCompleted})
        </Text>
        <View style={styles.wrap}>
          {[
            ...(save.profile.quests.daily?.quests ?? []),
            ...(save.profile.quests.weekly?.quests ?? []),
            ...(save.profile.quests.weekly?.legendary ? [save.profile.quests.weekly.legendary] : []),
          ].map((q) => (
            <Button
              key={q.id}
              label={`${q.period === 'daily' ? 'D' : 'W'} ${q.rarity[0]?.toUpperCase()}: ${q.title}`}
              variant="ghost"
              disabled={!!q.completedAt}
              onPress={() => usePlayerStore.getState().debug.completeQuest(q.id)}
            />
          ))}
        </View>
        <Button
          label="Refresh quests now"
          variant="secondary"
          onPress={() => usePlayerStore.getState().refreshQuests()}
        />
      </Section>

      <Section title="Haptics">
        <View style={styles.wrap}>
          {(Object.keys(HAPTIC_PATTERNS) as HapticPattern[]).map((p) => (
            <Button key={p} label={p} variant="ghost" onPress={() => services().haptics.trigger(p)} />
          ))}
        </View>
      </Section>

      <Section title="Sounds">
        <View style={styles.wrap}>
          {Array.from({ length: 10 }, (_, i) => (
            <Button key={i} label={`note ${i}`} variant="ghost" onPress={() => services().audio.playTile(i)} />
          ))}
          {(Object.keys(EFFECT_ASSETS) as SoundEffect[]).map((e) => (
            <Button key={e} label={e} variant="ghost" onPress={() => services().audio.play(e)} />
          ))}
        </View>
      </Section>

      <Section title="Storage migration">
        <Button
          label="Simulate v0 save + corrupt primary"
          variant="secondary"
          onPress={() => void simulateMigration()}
        />
        {migration ? <Mono>{migration}</Mono> : null}
      </Section>

      <Section title="Performance">
        <Mono>
          {perfMetrics.boot
            ? `boot: load save ${perfMetrics.boot.loadSaveMs.toFixed(0)} ms, dictionary+trie ${perfMetrics.boot.dictionaryMs.toFixed(0)} ms, first board ${perfMetrics.boot.firstBoardMs.toFixed(1)} ms`
            : 'boot metrics unavailable'}
          {`\nlast board generation ${lastGenMs.toFixed(1)} ms\ndictionary ${dict.size} words, trie ${dict.trie.nodeCount} nodes`}
        </Mono>
        <Button label="Benchmark 50 boards" variant="secondary" onPress={runBenchmark} />
        {bench ? <Mono>{bench}</Mono> : null}
      </Section>

      <Section title="Log level">
        <View style={styles.wrap}>
          {(['debug', 'info', 'warn', 'error', 'silent'] as LogLevel[]).map((l) => (
            <Button
              key={l}
              label={l}
              variant={l === logLevel ? 'primary' : 'ghost'}
              onPress={() => {
                setLogLevel(l);
                setLevel(l);
              }}
            />
          ))}
        </View>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={styles.section}>
      <Text style={[typography.label, { color: colors.accent }]}>{title}</Text>
      {children}
    </Card>
  );
}

function Flag({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.flag}>
      <Text style={[typography.body, { color: colors.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

function Mono({ children }: { children: React.ReactNode }) {
  return (
    <Text style={styles.mono} selectable>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.backgroundDeep,
    color: colors.text,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  words: { maxHeight: 180 },
  flag: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mono: { fontFamily: 'Courier', color: colors.text, fontSize: 13 },
});
