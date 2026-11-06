import { describe, expect, it } from 'vitest';
import { removeBuilding } from './geometry';
import { defaultPlan } from './schema';

describe('removeBuilding', () => {
  it('removes only the chosen building', () => {
    const plan = removeBuilding(defaultPlan(), 'grounds');
    expect(plan.buildings.map((building) => building.id)).toEqual(['main']);
  });

  it('keeps the last building', () => {
    const one = removeBuilding(defaultPlan(), 'grounds');
    expect(removeBuilding(one, 'main')).toBe(one);
  });
});
