import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { PetState } from '../state/types.js';
import { buildCardSvg, type CardMeta } from './card.js';

const DEFAULT_OUT = './gitgotchi-card.svg';

// Minimal shape of the bit of sharp we use, so tests can mock it.
export type SharpLike = (input: Buffer) => {
  png: () => { toFile: (path: string) => Promise<void> };
};

export interface ExportDeps {
  loadSharp?: () => Promise<SharpLike | null>;
  writeFileFn?: typeof writeFile;
}

export interface ExportResult {
  svgPath: string;
  pngPath?: string;
  messages: string[];
}

/** Write the pet's card. SVG always; PNG only when sharp is installed. Never throws for missing sharp. */
export async function exportCard(
  state: PetState,
  meta: CardMeta,
  opts: { out?: string; png?: boolean } = {},
  deps: ExportDeps = {},
): Promise<ExportResult> {
  const write = deps.writeFileFn ?? writeFile;
  const svgPath = opts.out ?? DEFAULT_OUT;
  const svg = buildCardSvg(state, meta);

  await mkdir(dirname(svgPath), { recursive: true });
  await write(svgPath, svg);
  const messages = [`Saved ${svgPath}`];

  if (!opts.png) return { svgPath, messages };

  const loadSharp = deps.loadSharp ?? defaultLoadSharp;
  const sharp = await loadSharp();
  if (!sharp) {
    messages.push('PNG needs sharp: `npm i -g sharp`, or just share the SVG.');
    return { svgPath, messages };
  }

  const pngPath = svgPath.replace(/\.svg$/, '') + '.png';
  await sharp(Buffer.from(svg)).png().toFile(pngPath);
  messages.push(`Saved ${pngPath}`);
  return { svgPath, pngPath, messages };
}

async function defaultLoadSharp(): Promise<SharpLike | null> {
  try {
    // Non-literal specifier: sharp is an optional peer, so typecheck must not
    // try to resolve it and builds must not bundle it.
    const spec = 'sharp';
    const mod = (await import(spec)) as { default: SharpLike };
    return mod.default;
  } catch {
    return null; // optional peer dep not installed
  }
}
