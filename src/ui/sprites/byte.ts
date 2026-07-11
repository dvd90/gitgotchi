import type { Mood, Stage } from '../../state/types.js';

export type SpriteSet = [string, string]; // two frames: idle + blink/wobble

// 3 chars each so faces line up. ASCII only — width math must match .length.
const EYES: Record<Mood, string> = {
  thriving: '^ ^',
  content: 'o o',
  hungry: 'O O',
  grubby: 'u u',
  lonely: '. .',
  sick: '@ @',
  critical: 'x x',
};
const MOUTH: Record<Mood, string> = {
  thriving: '\\_/',
  content: ' - ',
  hungry: ' o ',
  grubby: ' ~ ',
  lonely: ' . ',
  sick: ' ~ ',
  critical: ' _ ',
};
const BLINK = '- -';

/** Pad every row to the widest, join into one multiline frame. */
function frame(rows: string[]): string {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w)).join('\n');
}

function kid(eyes: string, mouth: string): string {
  return frame(['  ______  ', ` / ${eyes} \\ `, `|  ${mouth}  |`, ' \\______/ ', '  |    |  ']);
}

function baby(eyes: string, mouth: string): string {
  return frame([`  .--.  `, ` ( ${eyes} ) `, `  '${mouth}'  `]);
}

function egg(shift: number): string {
  const p = ' '.repeat(shift);
  return frame([`${p} __ `, `${p}/  \\`, `${p}|  |`, `${p}\\__/`]);
}

function moodMap(build: (eyes: string, mouth: string) => string): Record<Mood, SpriteSet> {
  const moods = Object.keys(EYES) as Mood[];
  return Object.fromEntries(
    moods.map((m) => [m, [build(EYES[m], MOUTH[m]), build(BLINK, MOUTH[m])] as SpriteSet]),
  ) as Record<Mood, SpriteSet>;
}

// Egg ignores mood: same sprite, a small wobble on the second frame.
const eggSet: SpriteSet = [egg(1), egg(0)];
const eggMoods = Object.fromEntries(
  (Object.keys(EYES) as Mood[]).map((m) => [m, eggSet]),
) as Record<Mood, SpriteSet>;

export const BYTE: Record<Stage, Record<Mood, SpriteSet>> = {
  egg: eggMoods,
  baby: moodMap(baby),
  kid: moodMap(kid),
  // v1 ships egg/baby/kid; older pets fall back to the kid sprite.
  adult: moodMap(kid),
  elder: moodMap(kid),
};
