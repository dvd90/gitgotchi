import { describe, expect, it } from 'vitest';
import { getSprite } from '../../src/ui/sprites/index.js';
import type { Mood, Stage } from '../../src/state/types.js';

const STAGES: Stage[] = ['egg', 'baby', 'kid'];
const MOODS: Mood[] = ['thriving', 'content', 'hungry', 'grubby', 'lonely', 'sick', 'critical'];

describe('sprite data invariants', () => {
  it('every shipped (stage, mood) resolves to 2 frames within 12×6, padded equal', () => {
    for (const stage of STAGES) {
      for (const mood of MOODS) {
        const set = getSprite('tabby', stage, mood);
        expect(set).toHaveLength(2);
        for (const frame of set) {
          const lines = frame.split('\n');
          expect(lines.length).toBeLessThanOrEqual(6);
          const widths = new Set(lines.map((l) => l.length));
          expect(widths.size).toBe(1); // all lines equal width
          expect([...widths][0]!).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it('unknown species falls back without throwing', () => {
    expect(getSprite('nonexistent', 'kid', 'content')).toHaveLength(2);
  });

  it('snapshot: kid, every mood, idle frame', () => {
    const frames = Object.fromEntries(MOODS.map((m) => [m, getSprite('tabby', 'kid', m)[0]]));
    expect(frames).toMatchSnapshot();
  });
});
