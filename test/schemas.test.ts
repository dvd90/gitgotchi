import { describe, expect, it } from 'vitest';
import { PetStateSchema, SnapshotSchema } from '../src/state/schemas.js';
import type { PetState } from '../src/state/types.js';

const newborn: PetState = {
  schemaVersion: 1,
  name: 'Byte',
  species: 'blob',
  stage: 'egg',
  born: 1_700_000_000_000,
  vitals: { health: 70, hunger: 100, hygiene: 100, social: 100 },
  mood: 'content',
  lifetime: { checkIns: 0, bestCoverage: 0, longestGreenStreak: 0 },
  history: [],
};

const midlife: PetState = {
  ...newborn,
  stage: 'adult',
  vitals: { health: 42, hunger: 60, hygiene: 80, social: 30 },
  mood: 'lonely',
  lifetime: { checkIns: 137, bestCoverage: 88, longestGreenStreak: 12 },
  history: [
    { timestamp: 1_700_000_100_000, vitals: newborn.vitals, mood: 'content' },
    {
      timestamp: 1_700_000_200_000,
      vitals: { health: 42, hunger: 60, hygiene: 80, social: 30 },
      mood: 'lonely',
    },
  ],
};

describe('PetStateSchema round-trip', () => {
  it.each([
    ['newborn', newborn],
    ['midlife', midlife],
  ])('parses %s state back to an equal value', (_label, state) => {
    const roundTripped = PetStateSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(roundTripped).toEqual(state);
  });
});

describe('PetStateSchema rejection', () => {
  it('rejects missing schemaVersion', () => {
    const { schemaVersion: _drop, ...rest } = newborn;
    expect(() => PetStateSchema.parse(rest)).toThrow();
  });

  it('rejects negative vitals', () => {
    expect(() =>
      PetStateSchema.parse({ ...newborn, vitals: { ...newborn.vitals, health: -1 } }),
    ).toThrow();
  });

  it('rejects vitals above 100', () => {
    expect(() =>
      PetStateSchema.parse({ ...newborn, vitals: { ...newborn.vitals, hunger: 101 } }),
    ).toThrow();
  });

  it('rejects an unknown mood', () => {
    expect(() => PetStateSchema.parse({ ...newborn, mood: 'ecstatic' })).toThrow();
  });
});

describe('SnapshotSchema is strict', () => {
  it('rejects extra fields not in the spec', () => {
    const snap = { timestamp: 1, vitals: newborn.vitals, mood: 'content', extra: true };
    expect(() => SnapshotSchema.parse(snap)).toThrow();
  });

  it('accepts exactly the spec fields', () => {
    const snap = { timestamp: 1, vitals: newborn.vitals, mood: 'content' as const };
    expect(SnapshotSchema.parse(snap)).toEqual(snap);
  });
});
