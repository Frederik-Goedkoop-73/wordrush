import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Quests from '../../app/quests';
import { forceComplete, refreshQuests } from '../../src/quests/questService';
import { configureServices } from '../../src/services';
import { NullAudioService } from '../../src/services/audioService';
import { HapticService, nullHapticDriver } from '../../src/services/hapticService';
import { MemoryStore, SaveRepository } from '../../src/services/storageService';
import { createDefaultSave } from '../../src/services/migrationService';
import { usePlayerStore } from '../../src/store/playerStore';
import { RARITY_COLOR } from '../../src/theme/rarity';
import { QUEST_RARITY_COLOR } from '../../src/theme/questRarity';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(cb, [cb]);
  },
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const NOW = new Date(2026, 11, 1, 10);
const audio = new NullAudioService();
const haptics = new HapticService(nullHapticDriver);

function setup(mutate: (p: ReturnType<typeof createDefaultSave>['profile']) => typeof p = (p) => p) {
  const save = createDefaultSave(NOW);
  save.profile = mutate(refreshQuests({ ...save.profile, id: 'ui' }, NOW).profile);
  usePlayerStore.setState({ save, status: 'ready' });
  return save;
}
const renderQuests = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Quests />
    </SafeAreaProvider>,
  );
const border = (id: string) => StyleSheet.flatten(screen.getByTestId(`quest-${id}`).props.style).borderColor;

describe('Quests screen', () => {
  beforeAll(() => {
    jest.useFakeTimers({ now: NOW });
    configureServices({ audio, haptics, saves: new SaveRepository(new MemoryStore()) });
  });
  afterAll(() => jest.useRealTimers());

  it('shows Daily and Weekly tabs with three rarity-bordered cards each', async () => {
    const save = setup();
    await renderQuests();
    expect(screen.getByTestId('quests-tab-daily')).toBeTruthy();
    expect(screen.getByTestId('quests-tab-weekly')).toBeTruthy();
    const [c1, c2, h] = save.profile.quests.daily!.quests;
    expect(border(c1!.id)).toBe(RARITY_COLOR.common); // identical to the Common cosmetic colour
    expect(border(c2!.id)).toBe(RARITY_COLOR.common);
    expect(border(h!.id)).toBe(QUEST_RARITY_COLOR.hard);
    expect(screen.getByTestId('quests-completed-count').props.children.join('')).toBe('0/3 completed');
    expect(screen.getByTestId('quest-countdown-daily')).toBeTruthy();
    // Every card shows title, objective, rarity, progress and both rewards.
    expect(screen.getByText(c1!.title)).toBeTruthy();
    expect(screen.getByText(c1!.objectiveText)).toBeTruthy();
    expect(screen.getByTestId(`quest-progress-${c1!.id}`).props.children.join('')).toBe(
      `0/${c1!.target.toLocaleString('en-US')}`,
    );
    expect(screen.getAllByText(`+${c1!.rewardXp} XP`).length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId('quests-tab-weekly'));
    expect(screen.getByTestId('quest-legendary-locked')).toBeTruthy();
    expect(screen.getByTestId('quest-countdown-weekly')).toBeTruthy();
  });

  it('reveals the Legendary once with its sound and haptic', async () => {
    const play = jest.spyOn(audio, 'play');
    const trigger = jest.spyOn(haptics, 'trigger');
    setup((p) => {
      for (const q of p.quests.weekly!.quests) p = forceComplete(p, q.id, NOW).profile;
      return p;
    });
    await renderQuests(); // opens on Weekly because a reveal is pending
    const legend = usePlayerStore.getState().save.profile.quests.weekly!.legendary!;
    expect(screen.getByTestId('quest-legendary')).toBeTruthy();
    expect(border(legend.id)).toBe(RARITY_COLOR.legendary);
    expect(play).toHaveBeenCalledWith('legendaryReveal');
    expect(trigger).toHaveBeenCalledWith('legendaryReveal');
    expect(usePlayerStore.getState().save.profile.quests.weekly!.legendaryRevealedAt).not.toBeNull();
    expect(screen.getByTestId('quests-completed-count').props.children.join('')).toBe('3/4 completed');

    play.mockClear();
    screen.unmount();
    await renderQuests();
    expect(play).not.toHaveBeenCalledWith('legendaryReveal');
  });
});
