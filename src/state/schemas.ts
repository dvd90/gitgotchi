import { z } from 'zod';
import { safeName } from './name.js';
import type { PetState, Snapshot, VitalStats } from './types.js';

const vital = z.number().min(0).max(100);

export const VitalStatsSchema = z.object({
  health: vital,
  hunger: vital,
  hygiene: vital,
  social: vital,
});

export const MoodSchema = z.enum([
  'thriving',
  'content',
  'hungry',
  'grubby',
  'lonely',
  'sick',
  'critical',
]);

export const StageSchema = z.enum(['egg', 'baby', 'kid', 'adult', 'elder']);

export const SnapshotSchema = z
  .object({
    timestamp: z.number(),
    vitals: VitalStatsSchema,
    mood: MoodSchema,
  })
  .strict();

export const PetStateSchema = z.object({
  schemaVersion: z.literal(1),
  // Sanitize at the persistence boundary: covers `rename` input and a
  // hand-edited state.json alike, so nothing downstream has to re-check.
  name: z
    .string()
    .transform(safeName)
    .transform((n) => n || 'Byte'),
  species: z.string(),
  stage: StageSchema,
  born: z.number(),
  vitals: VitalStatsSchema,
  mood: MoodSchema,
  lifetime: z.object({
    checkIns: z.number(),
    bestCoverage: z.number(),
    longestGreenStreak: z.number(),
  }),
  history: z.array(SnapshotSchema).max(50),
});

// Compile-time guarantee that schemas and hand-written types stay in lockstep.
type _AssertVitals = AssertEqual<z.infer<typeof VitalStatsSchema>, VitalStats>;
type _AssertSnapshot = AssertEqual<z.infer<typeof SnapshotSchema>, Snapshot>;
type _AssertPetState = AssertEqual<z.infer<typeof PetStateSchema>, PetState>;
type AssertEqual<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;
