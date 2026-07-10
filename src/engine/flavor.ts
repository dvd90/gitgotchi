import type { Mood } from '../state/types.js';

// Dry, funny, never preachy. ≥ 3 lines per mood. The pet never guilt-trips.
export const FLAVOR: Record<Mood, string[]> = {
  thriving: [
    'Byte is doing yoga on a green build. Nothing hurts.',
    'Byte purrs at the coverage number and refuses to explain why.',
    'Everything is fine. Byte is suspicious of how fine everything is.',
  ],
  content: [
    'Byte naps. The repo is, frankly, acceptable.',
    'Byte has seen worse. Byte says nothing.',
    'A calm day. Byte reorganizes its pebbles.',
  ],
  hungry: [
    'Byte eyes the commit log and sighs.',
    'It has been a while since a commit. Byte waits by the door.',
    'Byte gnaws thoughtfully on a stale branch.',
  ],
  grubby: [
    'Byte counts the TODOs and loses its place around forty.',
    'Byte tracks little muddy FIXME prints across the floor.',
    'Byte found a HACK. Byte pretends it did not.',
  ],
  lonely: [
    'Byte stares at a branch nobody has visited in weeks.',
    'Byte pushed nothing today. Byte understands.',
    'The stale branches hum a quiet song. Byte listens.',
  ],
  sick: [
    'Byte holds a thermometer. The CI is red. Byte is also red.',
    'Byte lies down near the failing tests, unwell.',
    'Byte read the stack trace and needs a moment.',
  ],
  critical: [
    'Byte is in the blanket fort and will not be taking questions.',
    'Byte has entered survival mode. Snacks would help.',
    'Byte is technically still alive. Technically.',
  ],
};
