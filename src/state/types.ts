// What the creature feels. Derived from RepoSignals by the pure engine.
export interface VitalStats {
  health: number; // 0-100  ← CI + coverage
  hunger: number; // 0-100  ← commit recency ("commits are food")
  hygiene: number; // 0-100  ← TODO/FIXME/HACK density
  social: number; // 0-100  ← stale branches, unpushed work
}

export type Mood = 'thriving' | 'content' | 'hungry' | 'grubby' | 'lonely' | 'sick' | 'critical';

export type Stage = 'egg' | 'baby' | 'kid' | 'adult' | 'elder';

// A point-in-time record kept in the history ring buffer.
export interface Snapshot {
  timestamp: number;
  vitals: VitalStats;
  mood: Mood;
}

export interface PetState {
  schemaVersion: 1;
  name: string;
  species: string; // determined at birth from repo hash — every repo's pet is different
  stage: Stage;
  born: number;
  vitals: VitalStats;
  mood: Mood;
  lifetime: { checkIns: number; bestCoverage: number; longestGreenStreak: number };
  history: Snapshot[]; // ring buffer, max 50
}
