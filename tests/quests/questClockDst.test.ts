/**
 * Daylight-saving transitions in a real time zone. Jest's globalSetup pins
 * TZ=Europe/Brussels for all workers (tests/globalSetup.js).
 */

import { msUntilReset, nextReset, periodKey } from '../../src/quests/questClock';

it('runs in the pinned Europe/Brussels time zone', () => {
  expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(-60);
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-120);
});

describe('quest resets across daylight saving (Europe/Brussels)', () => {
  it('spring forward: the 23-hour day still resets at local midnight', () => {
    const morning = new Date(2026, 2, 29, 1, 0); // 29 Mar 2026, clocks go 02:00 -> 03:00
    expect(periodKey('daily', morning)).toBe('2026-03-29');
    const reset = nextReset('daily', morning);
    expect(reset.getDate()).toBe(30);
    expect(reset.getHours()).toBe(0);
    expect(msUntilReset('daily', new Date(2026, 2, 29, 0, 0))).toBe(23 * 3_600_000);
  });

  it('fall back: the 25-hour day still resets at local midnight', () => {
    expect(msUntilReset('daily', new Date(2026, 9, 25, 0, 0))).toBe(25 * 3_600_000);
    // Weekly reset on Monday 26 Oct 2026 at local midnight.
    const reset = nextReset('weekly', new Date(2026, 9, 25, 12, 0));
    expect([reset.getFullYear(), reset.getMonth(), reset.getDate(), reset.getHours()]).toEqual([2026, 9, 26, 0]);
  });
});
