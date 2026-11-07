import { describe, expect, it } from 'vitest';
import { fitRoomLabel, MIN_LABEL_SIZE } from './geometry';

describe('fitRoomLabel', () => {
  it('uses the largest size when the name fits', () => {
    expect(fitRoomLabel('Clinic', 200, 100, 14)).toEqual({
      lines: ['Clinic'],
      fontSize: 14,
      rotated: false,
    });
  });

  it('shrinks a long name to the room width', () => {
    const label = fitRoomLabel('10 - Diophantus', 55, 40, 14);
    expect(label.fontSize).toBeLessThan(14);
    expect(label.fontSize * 15 * 0.56).toBeLessThanOrEqual(55);
  });

  it('puts each class of a shared room on its own line', () => {
    const label = fitRoomLabel('12 - Leavitt / 11 - Lovelace', 60, 60, 14);
    expect(label.lines).toEqual(['12 - Leavitt', '11 - Lovelace']);
  });

  it('turns the name sideways in a tall narrow room', () => {
    expect(fitRoomLabel('Stairs', 12, 100, 14).rotated).toBe(true);
  });

  it('wraps a long name so a small room still shows it', () => {
    const label = fitRoomLabel('Emergency Stairs', 33, 17, 11);
    expect(label.lines).toEqual(['Emergency', 'Stairs']);
    expect(label.fontSize).toBeGreaterThanOrEqual(MIN_LABEL_SIZE);
  });

  it('hides a name that would be too small to read', () => {
    const label = fitRoomLabel('Science Laboratory (Sky Lab)', 8, 8, 14);
    expect(label.lines).toEqual([]);
    expect(MIN_LABEL_SIZE).toBeGreaterThan(label.fontSize);
  });

  it('shows nothing for an unnamed room', () => {
    expect(fitRoomLabel('  ', 100, 100, 14).lines).toEqual([]);
  });
});
