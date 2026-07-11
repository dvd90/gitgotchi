import type { Mood, Stage } from '../../state/types.js';

export type SpriteSet = [string, string]; // two frames: idle + blink/wobble

// One glyph per eye + one for the mouth. All single-cell (box-drawing and
// geometric glyphs are width 1), so frame width == string length holds.
const EYES: Record<Mood, string> = {
  thriving: '^',
  content: '•',
  hungry: '◕',
  grubby: '◔',
  lonely: '•',
  sick: '@',
  critical: 'x',
};
const MOUTH: Record<Mood, string> = {
  thriving: '◡',
  content: '◡',
  hungry: 'o',
  grubby: '~',
  lonely: '⌣',
  sick: '~',
  critical: '~',
};
const BLINK = '-';

/** Pad every row to the widest, join into one multiline frame. */
function frame(rows: string[]): string {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w)).join('\n');
}

// Chunky kid with antennae + feet (also used for adult/elder in v1).
function kid(e: string, m: string): string {
  return frame([' ╭╮  ╭╮ ', '╭┴┴──┴┴╮', `│ ${e}  ${e} │`, `│  ${m}   │`, '╰─┬──┬─╯', '  ╵  ╵  ']);
}

// Rounder, footless just-hatched baby.
function baby(e: string, m: string): string {
  return frame([' ╭╮╭╮ ', '╭┴──┴╮', `│${e}  ${e}│`, `│ ${m}  │`, '╰────╯']);
}

// Egg ignores mood; two frames give it a gentle shimmer.
function egg(speckleRight: boolean): string {
  return frame([' ╭──╮ ', speckleRight ? '╭╯ ··╮' : '╭╯·· ╮', '│    │', '╰╮  ╭╯', ' ╰──╯ ']);
}

function moodMap(build: (e: string, m: string) => string): Record<Mood, SpriteSet> {
  const moods = Object.keys(EYES) as Mood[];
  return Object.fromEntries(
    moods.map((mood) => [
      mood,
      [build(EYES[mood], MOUTH[mood]), build(BLINK, MOUTH[mood])] as SpriteSet,
    ]),
  ) as Record<Mood, SpriteSet>;
}

const eggSet: SpriteSet = [egg(false), egg(true)];
const eggMoods = Object.fromEntries(
  (Object.keys(EYES) as Mood[]).map((mood) => [mood, eggSet]),
) as Record<Mood, SpriteSet>;

export const BYTE: Record<Stage, Record<Mood, SpriteSet>> = {
  egg: eggMoods,
  baby: moodMap(baby),
  kid: moodMap(kid),
  // v1 ships egg/baby/kid; older pets fall back to the kid sprite.
  adult: moodMap(kid),
  elder: moodMap(kid),
};
