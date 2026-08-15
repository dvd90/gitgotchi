import { barColor } from '../ui/bars.js';
import { VITAL_ROWS } from '../ui/bars.js';
import { computeMood } from '../engine/mood.js';
import { ageDays } from '../ui/age.js';
import { getSprite } from '../ui/sprites/index.js';
import { stripControl } from '../state/name.js';
import type { PetState } from '../state/types.js';

// Social-card ratio. Deterministic: no timestamps, age from injected clock.
const W = 1200;
const H = 630;
const BG = '#0d1117';
const FG = '#c9d1d9';
const MUTED = '#8b949e';
const TRACK = '#21262d';
// A card gets shared away from its repo, so it carries its own attribution.
const HOME_URL = 'github.com/dvd90/gitgotchi';
const SVG_COLOR: Record<'green' | 'yellow' | 'red', string> = {
  green: '#3fb950',
  yellow: '#d29922',
  red: '#f85149',
};

export interface CardMeta {
  repoName: string;
  clock: () => number;
  seed: number;
}

/**
 * Seed the card's flavor line from the pet's condition rather than from when
 * you looked at it. A card is a file people commit and re-share, so an
 * unchanged pet has to render identical bytes — seeding off the last check-in
 * timestamp rewrote the flavor line on every run.
 */
export function cardSeed(state: PetState): number {
  const { health, hunger, hygiene, social } = state.vitals;
  const key = `${state.stage}|${state.mood}|${health}|${hunger}|${hygiene}|${social}`;
  let hash = 2166136261; // FNV-1a, same as species picking
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** XML-escape and drop control bytes — the card's only text boundary. */
function esc(s: string): string {
  return stripControl(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

/** Build a deterministic share-card SVG for a pet. Same state → identical bytes. */
export function buildCardSvg(state: PetState, meta: CardMeta): string {
  const { flavor } = computeMood(state.vitals, meta.seed);
  const name = truncate(state.name, 24);
  const repo = truncate(meta.repoName, 42);
  const subtitle = `${state.stage} · day ${ageDays(state.born, meta.clock)} · ${repo}`;
  const accent = SVG_COLOR[barColor(state.vitals.health)];

  const spriteLines = getSprite(state.species, state.stage, state.mood)[0].split('\n');
  const spriteText = spriteLines
    .map((line, i) => `<tspan x="80" dy="${i === 0 ? 0 : 54}">${esc(line)}</tspan>`)
    .join('');

  const bars = VITAL_ROWS.map((row, i) => {
    const value = state.vitals[row.key];
    const y = 250 + i * 64;
    const fill = SVG_COLOR[barColor(value)];
    const trackW = 380;
    const fillW = Math.round((trackW * value) / 100);
    return `
      <text x="640" y="${y + 22}" font-size="26" fill="${FG}">${esc(row.label)}</text>
      <rect x="780" y="${y}" width="${trackW}" height="30" rx="6" fill="${TRACK}" />
      <rect x="780" y="${y}" width="${fillW}" height="30" rx="6" fill="${fill}" />
      <text x="${780 + trackW + 16}" y="${y + 23}" font-size="24" fill="${MUTED}">${value}</text>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
  <rect width="${W}" height="${H}" fill="${BG}" />
  <rect x="0" y="0" width="12" height="${H}" fill="${accent}" />
  <text x="80" y="90" font-size="52" font-weight="bold" fill="${FG}">${esc(name)}</text>
  <text x="80" y="132" font-size="28" fill="${MUTED}">${esc(subtitle)}</text>
  <text y="230" font-size="46" fill="${accent}" xml:space="preserve">${spriteText}</text>
  <text x="80" y="560" font-size="28" fill="${FG}">${esc(truncate(flavor, 60))}</text>
  ${bars}
  <text x="80" y="600" font-size="22" fill="${accent}">npx gitgotchi</text>
  <text x="${W - 80}" y="600" font-size="22" fill="${MUTED}" text-anchor="end">${esc(repo)} · ${esc(HOME_URL)}</text>
</svg>`;
}
