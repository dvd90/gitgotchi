import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildCardSvg, cardSeed } from '../../src/share/card.js';
import { exportCard, type SharpLike } from '../../src/share/export.js';
import type { Mood, PetState } from '../../src/state/types.js';

const born = 1_700_000_000_000;
const clock = () => born + 30 * 24 * 60 * 60 * 1000; // day 30
const meta = { repoName: 'gitgotchi', clock, seed: 0 };

const stateWith = (mood: Mood): PetState => ({
  schemaVersion: 1,
  name: 'Byte',
  species: 'tabby',
  stage: 'kid',
  born,
  vitals: { health: 82, hunger: 45, hygiene: 20, social: 95 },
  mood,
  lifetime: { checkIns: 30, bestCoverage: 60, longestGreenStreak: 4 },
  history: [],
});

const MOODS: Mood[] = ['thriving', 'content', 'hungry', 'grubby', 'lonely', 'sick', 'critical'];

describe('buildCardSvg', () => {
  it('snapshot per mood', () => {
    const svgs = Object.fromEntries(MOODS.map((m) => [m, buildCardSvg(stateWith(m), meta)]));
    expect(svgs).toMatchSnapshot();
  });

  it('is deterministic: same state → identical bytes', () => {
    expect(buildCardSvg(stateWith('content'), meta)).toBe(buildCardSvg(stateWith('content'), meta));
  });

  describe('cardSeed', () => {
    it('ignores when you looked, so an unchanged pet renders identical bytes', () => {
      const pet = stateWith('content');
      const monday = { ...pet, history: [{ timestamp: 1, vitals: pet.vitals, mood: pet.mood }] };
      const tuesday = { ...pet, history: [{ timestamp: 2, vitals: pet.vitals, mood: pet.mood }] };

      expect(cardSeed(monday)).toBe(cardSeed(tuesday));
      expect(buildCardSvg(monday, { ...meta, seed: cardSeed(monday) })).toBe(
        buildCardSvg(tuesday, { ...meta, seed: cardSeed(tuesday) }),
      );
    });

    it('changes when the pet changes', () => {
      const pet = stateWith('content');
      expect(cardSeed(pet)).not.toBe(cardSeed({ ...pet, mood: 'sick' }));
      expect(cardSeed(pet)).not.toBe(
        cardSeed({ ...pet, vitals: { ...pet.vitals, health: pet.vitals.health - 1 } }),
      );
      expect(cardSeed(pet)).not.toBe(cardSeed({ ...pet, stage: 'adult' }));
    });
  });

  it('truncates long repo and pet names with an ellipsis', () => {
    const long = { ...meta, repoName: 'a'.repeat(60) };
    const state = { ...stateWith('content'), name: 'z'.repeat(60) };
    const svg = buildCardSvg(state, long);
    expect(svg).toContain('…');
    expect(svg).not.toContain('a'.repeat(60));
    expect(svg).not.toContain('z'.repeat(60));
  });

  it('escapes XML-special characters in names', () => {
    const svg = buildCardSvg({ ...stateWith('content'), name: 'a<b>&"c' }, meta);
    expect(svg).not.toContain('<b>');
    expect(svg).toContain('&#60;'); // <
  });

  it('drops control bytes so a shared card carries no escape sequences', () => {
    const esc = String.fromCharCode(27);
    const svg = buildCardSvg({ ...stateWith('content'), name: `a${esc}[31mb` }, meta);
    expect(svg).not.toContain(esc);
  });

  it('carries its own attribution and install line, since cards get shared', () => {
    const svg = buildCardSvg(stateWith('content'), meta);
    expect(svg).toContain('npx gitgotchi');
    expect(svg).toContain('github.com/dvd90/gitgotchi');
    expect(svg).toContain('gitgotchi'); // the repo it came from
  });
});

describe('exportCard', () => {
  const dirs: string[] = [];
  const tmp = async () => {
    const d = await mkdtemp(join(tmpdir(), 'gitgotchi-card-'));
    dirs.push(d);
    return d;
  };
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it('writes SVG to a custom -o path', async () => {
    const d = await tmp();
    const out = join(d, 'my-card.svg');
    const res = await exportCard(stateWith('content'), meta, { out });
    expect(res.svgPath).toBe(out);
    expect(await readFile(out, 'utf8')).toContain('<svg');
  });

  it('creates nested directories for the output path', async () => {
    const d = await tmp();
    const out = join(d, 'nested', 'deep', 'card.svg');
    await exportCard(stateWith('content'), meta, { out });
    expect(existsSync(out)).toBe(true);
  });

  it('--png without sharp → friendly message, exit-clean, no PNG file', async () => {
    const d = await tmp();
    const out = join(d, 'card.svg');
    const res = await exportCard(
      stateWith('content'),
      meta,
      { out, png: true },
      { loadSharp: async () => null },
    );
    expect(res.pngPath).toBeUndefined();
    expect(res.messages.some((m) => m.includes('sharp'))).toBe(true);
    expect(existsSync(join(d, 'card.png'))).toBe(false);
  });

  it('--png with sharp → sharp called with the SVG buffer', async () => {
    const d = await tmp();
    const out = join(d, 'card.svg');
    const toFile = vi.fn(async () => {});
    const png = vi.fn(() => ({ toFile }));
    const sharp = vi.fn(() => ({ png })) as unknown as SharpLike;

    const res = await exportCard(
      stateWith('content'),
      meta,
      { out, png: true },
      { loadSharp: async () => sharp },
    );
    expect(sharp).toHaveBeenCalledOnce();
    const arg = (sharp as unknown as { mock: { calls: [Buffer][] } }).mock.calls[0]![0];
    expect(Buffer.isBuffer(arg)).toBe(true);
    expect(arg.toString('utf8')).toContain('<svg');
    expect(res.pngPath).toBe(join(d, 'card.png'));
    expect(toFile).toHaveBeenCalledWith(join(d, 'card.png'));
  });
});
