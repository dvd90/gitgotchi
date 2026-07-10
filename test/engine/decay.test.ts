import { describe, expect, it } from 'vitest';
import { applyDecay } from '../../src/engine/decay.js';
import type { VitalStats } from '../../src/state/types.js';

const base: VitalStats = { health: 80, hunger: 100, hygiene: 60, social: 90 };

describe('applyDecay', () => {
  it('0h is the identity', () => {
    expect(applyDecay(base, 0)).toEqual(base);
  });

  it('23h is still the identity (no full day elapsed)', () => {
    expect(applyDecay(base, 23)).toEqual(base);
  });

  it('24h is exactly one step: −5 hunger, −3 social', () => {
    expect(applyDecay(base, 24)).toEqual({ ...base, hunger: 95, social: 87 });
  });

  it('leaves hygiene and health untouched', () => {
    const out = applyDecay(base, 48);
    expect(out.hygiene).toBe(base.hygiene);
    expect(out.health).toBe(base.health);
  });

  it('30 days caps decay at 40 per stat and floors at 0', () => {
    const out = applyDecay({ health: 50, hunger: 30, hygiene: 50, social: 50 }, 30 * 24);
    expect(out.hunger).toBe(0); // 30 − 40 → floor 0
    expect(out.social).toBe(10); // 50 − 40
  });
});
