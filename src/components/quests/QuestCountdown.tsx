/** Live countdown to the next quest reset; calls onExpire when the period rolls over. */
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { formatCountdown, msUntilReset } from '../../quests/questClock';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import type { QuestPeriod } from '../../types/quests';

export function QuestCountdown({ period, onExpire }: { period: QuestPeriod; onExpire: () => void }) {
  // `now` ticks every second; the remaining time is derived during render.
  const [now, setNow] = useState(() => Date.now());
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    let last = msUntilReset(period, new Date());
    const id = setInterval(() => {
      const d = new Date();
      const next = msUntilReset(period, d);
      // A jump upwards means the period rolled over (midnight / Monday or a clock change).
      if (next > last + 1000) expire.current();
      last = next;
      setNow(d.getTime());
    }, 1000);
    return () => clearInterval(id);
  }, [period]);

  const ms = msUntilReset(period, new Date(now));
  return (
    <Text
      style={[typography.label, { color: colors.textMuted, textTransform: 'none' }]}
      accessibilityLabel={`${period === 'daily' ? 'Daily' : 'Weekly'} quests reset in ${formatCountdown(ms)}`}
      testID={`quest-countdown-${period}`}
    >
      Resets in {formatCountdown(ms)}
    </Text>
  );
}
