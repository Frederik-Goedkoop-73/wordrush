import {
  comboTimeRemaining,
  currentCombo,
  EMPTY_COMBO,
  isComboActive,
  isComboMilestone,
  registerAccepted,
} from '../../src/engine/comboEngine';

describe('combo engine', () => {
  it('extends the chain within the 3 second window', () => {
    let c = registerAccepted(EMPTY_COMBO, 1000);
    expect(c.count).toBe(1);
    c = registerAccepted(c, 3500);
    expect(c.count).toBe(2);
    c = registerAccepted(c, 6500); // exactly 3000ms later still counts
    expect(c.count).toBe(3);
  });

  it('expires after the window and restarts at 1', () => {
    let c = registerAccepted(EMPTY_COMBO, 0);
    c = registerAccepted(c, 1000);
    expect(isComboActive(c, 4001)).toBe(false);
    expect(currentCombo(c, 4001).count).toBe(0);
    c = registerAccepted(c, 4001);
    expect(c.count).toBe(1);
  });

  it('reports remaining window fraction', () => {
    const c = registerAccepted(EMPTY_COMBO, 0);
    expect(comboTimeRemaining(c, 0)).toBe(1);
    expect(comboTimeRemaining(c, 1500)).toBeCloseTo(0.5);
    expect(comboTimeRemaining(c, 3001)).toBe(0);
  });

  it('knows its milestones', () => {
    expect(isComboMilestone(3)).toBe(true);
    expect(isComboMilestone(4)).toBe(false);
  });
});
