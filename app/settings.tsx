import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { Header } from '../src/components/ui/Header';
import { ConfirmModal } from '../src/components/ui/Modal';
import { Screen } from '../src/components/ui/Screen';
import { DICTIONARY_CREDIT, DICTIONARY_METADATA } from '../src/dictionary/dictionaryMetadata';
import { usePlayerStore } from '../src/store/playerStore';
import { updateSettings, useSettings } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import type { Settings as SettingsT } from '../src/types/player';
import { formatNumber } from '../src/utils/formatting';

export default function Settings() {
  const settings = useSettings();
  const [confirming, setConfirming] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const meta = DICTIONARY_METADATA;

  return (
    <Screen scroll style={styles.screen}>
      <Header title="Settings" />
      <Card style={styles.gap}>
        <Toggle label="Sound effects" value={settings.sound} onChange={(v) => updateSettings({ sound: v })} />
        <Volume
          label="Effects volume"
          value={settings.sfxVolume}
          disabled={!settings.sound}
          onChange={(v) => updateSettings({ sfxVolume: v })}
        />
        <Toggle label="Music" value={settings.music} onChange={(v) => updateSettings({ music: v })} />
        <Volume
          label="Music volume"
          value={settings.musicVolume}
          disabled={!settings.music}
          onChange={(v) => updateSettings({ musicVolume: v })}
        />
        <Toggle label="Haptics" value={settings.haptics} onChange={(v) => updateSettings({ haptics: v })} />
        <View style={styles.gapSm}>
          <Text style={[typography.body, { color: colors.text }]}>Reduced motion</Text>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {(['system', 'on', 'off'] as SettingsT['reducedMotion'][]).map((v) => (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ selected: settings.reducedMotion === v }}
                onPress={() => updateSettings({ reducedMotion: v })}
                style={[styles.segBtn, settings.reducedMotion === v && styles.segActive]}
              >
                <Text
                  style={[
                    typography.body,
                    { color: settings.reducedMotion === v ? colors.backgroundDeep : colors.text },
                  ]}
                >
                  {v === 'system' ? 'Use system' : v === 'on' ? 'On' : 'Off'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      <Card style={styles.gapSm}>
        <Text style={[typography.label, { color: colors.textMuted }]}>Dictionary</Text>
        <Text style={[typography.body, { color: colors.text }]}>
          {formatNumber(meta.counts.total)} words ({formatNumber(meta.counts.threeLetter)} curated three-letter words),
          British and American spellings. Works fully offline.
        </Text>
        <Text style={[typography.body, { color: colors.textMuted, fontSize: 14 }]}>{DICTIONARY_CREDIT}</Text>
        <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>
          Dictionary v{meta.dictionaryVersion}
        </Text>
      </Card>

      <Card style={styles.gapSm}>
        <Text style={[typography.label, { color: colors.textMuted }]}>Progress</Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>
          Resetting removes your level, coins, upgrades, avatars, themes, achievements and records on this device.
          Settings are kept.
        </Text>
        <Button
          label={resetDone ? 'Progress reset' : 'Reset progress'}
          variant="danger"
          disabled={resetDone}
          onPress={() => setConfirming(true)}
          testID="reset-progress"
        />
      </Card>

      <Text style={[typography.label, styles.version]}>WordRush {Constants.expoConfig?.version ?? ''}</Text>
      {__DEV__ && <Button label="Developer tools" variant="ghost" onPress={() => router.push('/debug')} />}

      <ConfirmModal
        visible={confirming}
        title="Reset all progress?"
        message="This cannot be undone."
        confirmLabel="Reset"
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void usePlayerStore
            .getState()
            .resetProgress()
            .then(() => setResetDone(true));
        }}
      />
    </Screen>
  );
}

/** 0-100% in steps of 10 (no slider dependency; large touch targets). */
function Volume({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  const pct = Math.round(value * 100);
  const step = (d: number) => onChange(Math.max(0, Math.min(100, pct + d)) / 100);
  return (
    <View
      style={[styles.toggle, disabled && { opacity: 0.5 }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct, text: `${pct}%` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 10 : -10)}
    >
      <Text style={[typography.body, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={() => step(-10)} style={styles.stepBtn} hitSlop={6} testID={`${label}-down`}>
          <Text style={[typography.heading, { color: colors.text }]}>−</Text>
        </Pressable>
        <Text style={[typography.number, styles.stepValue]}>{pct}%</Text>
        <Pressable onPress={() => step(10)} style={styles.stepBtn} hitSlop={6} testID={`${label}-up`}>
          <Text style={[typography.heading, { color: colors.text }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={[typography.body, { color: colors.text }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accentDeep, false: colors.border }}
        thumbColor={value ? colors.accent : colors.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  gap: { gap: spacing.lg },
  gapSm: { gap: spacing.sm },
  toggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  segment: { flexDirection: 'row', gap: spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.backgroundDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { color: colors.text, minWidth: 56, textAlign: 'center' },
  segBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.backgroundDeep,
  },
  segActive: { backgroundColor: colors.accent },
  version: { color: colors.textSubtle, textAlign: 'center', textTransform: 'none' },
});
