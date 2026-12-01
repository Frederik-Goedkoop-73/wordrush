import * as Haptics from 'expo-haptics';
import type { HapticDriver, ImpactStyle, NotificationStyle } from './hapticService';

const IMPACT: Record<ImpactStyle, Haptics.ImpactFeedbackStyle> = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
  soft: Haptics.ImpactFeedbackStyle.Soft,
  rigid: Haptics.ImpactFeedbackStyle.Rigid,
};

const NOTIFY: Record<NotificationStyle, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
};

export const expoHapticDriver: HapticDriver = {
  selection: () => Haptics.selectionAsync(),
  impact: (style) => Haptics.impactAsync(IMPACT[style]),
  notification: (style) => Haptics.notificationAsync(NOTIFY[style]),
};
