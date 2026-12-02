import {
  formatCountdown,
  localDateKey,
  msUntilReset,
  nextReset,
  periodKey,
  startOfLocalWeek,
} from '../../src/quests/questClock';
import { local } from '../helpers/quests';

describe('quest clock (local time)', () => {
  it('daily key is the local calendar date', () => {
    expect(periodKey('daily', local(2026, 12, 1, 0, 0))).toBe('2026-12-01');
    expect(periodKey('daily', local(2026, 12, 1, 23, 59))).toBe('2026-12-01');
    expect(periodKey('daily', local(2026, 12, 2, 0, 0))).toBe('2026-12-02');
  });

  it('weekly key is the Monday of the week (Monday to Sunday)', () => {
    // 2026-11-30 is a Monday.
    expect(periodKey('weekly', local(2026, 11, 30, 0, 0))).toBe('2026-11-30');
    expect(periodKey('weekly', local(2026, 12, 2))).toBe('2026-11-30');
    expect(periodKey('weekly', local(2026, 12, 6, 23, 59))).toBe('2026-11-30'); // Sunday night
    expect(periodKey('weekly', local(2026, 12, 7, 0, 0))).toBe('2026-12-07'); // Monday midnight
  });

  it('handles week starts across month and year boundaries', () => {
    expect(localDateKey(startOfLocalWeek(local(2027, 1, 1)))).toBe('2026-12-28'); // Friday 1 Jan 2027
    expect(localDateKey(startOfLocalWeek(local(2026, 3, 1)))).toBe('2026-02-23'); // Sunday
  });

  it('next reset is the next local midnight / next Monday midnight', () => {
    expect(nextReset('daily', local(2026, 12, 1, 15, 30)).getTime()).toBe(local(2026, 12, 2, 0, 0).getTime());
    expect(nextReset('weekly', local(2026, 12, 1, 15, 30)).getTime()).toBe(local(2026, 12, 7, 0, 0).getTime());
    expect(nextReset('weekly', local(2026, 12, 7, 0, 0)).getTime()).toBe(local(2026, 12, 14, 0, 0).getTime());
    expect(msUntilReset('daily', local(2026, 12, 1, 23, 0))).toBe(3_600_000);
  });

  it('keys compare chronologically as strings', () => {
    expect('2026-12-31' < '2027-01-01').toBe(true);
    expect('2026-09-30' < '2026-10-01').toBe(true);
  });

  it('formats the countdown', () => {
    expect(formatCountdown(2 * 86_400_000 + 4 * 3_600_000)).toBe('2d 4h');
    expect(formatCountdown(5 * 3_600_000 + 7 * 60_000)).toBe('5h 07m');
    expect(formatCountdown(3 * 60_000 + 7_000)).toBe('3m 07s');
    expect(formatCountdown(-5)).toBe('0m 00s');
  });
});
