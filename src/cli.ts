#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ../package.json resolves the same from src/cli.ts (tsx) and dist/cli.js.
const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

const HELP = `gitgotchi — a codebase Tamagotchi in your terminal.

Usage:
  gitgotchi               meet your pet (one-shot status)
  gitgotchi watch [-i s]  live view, refreshing every 60s (min 10)
  gitgotchi card [-o p]   export a share card SVG (--png needs sharp)
  gitgotchi init          name your pet
  gitgotchi rename <name> rename your pet
  gitgotchi --json        machine-readable state (for status bars)
  gitgotchi --report p    check in once; block on stdout, JSON to p
  gitgotchi --version     print the version
  gitgotchi --help        show this help

Your pet reflects the repo: fresh commits feed it, failing CI makes it
sick, stale branches make it lonely. It never blocks and never nags.`;

export interface Io {
  out: (line: string) => void;
}

/** Parse args and dispatch. Never exits non-zero (ambient principle). */
export async function main(
  argv: string[],
  io: Io = { out: console.log },
  repoPath: string = process.cwd(),
): Promise<number> {
  const [cmd, ...rest] = argv;

  if (cmd === '--version' || cmd === '-v') {
    io.out(pkg.version);
    return 0;
  }
  if (cmd === '--help' || cmd === '-h') {
    io.out(HELP);
    return 0;
  }

  if (cmd === '--json') {
    const { jsonDump } = await import('./commands.js');
    io.out(JSON.stringify(await jsonDump(repoPath)));
    return 0;
  }

  switch (cmd) {
    case undefined:
    case '--report':
    case '--card':
    case 'status': {
      const report = flagValue(argv, '--report');
      const card = flagValue(argv, '--card');
      if (report === MISSING || card === MISSING) {
        const flag = report === MISSING ? '--report' : '--card';
        io.out(`\`${flag}\` needs a file path, e.g. \`gitgotchi ${flag} out\`.`);
        return 0;
      }
      const { oneShot } = await import('./ui/launch.js');
      await oneShot(repoPath, io, { report, card });
      return 0;
    }
    case 'watch': {
      const interval = intervalOf(rest);
      if ('error' in interval) {
        io.out(interval.error);
        return 0;
      }
      const { watch } = await import('./ui/launch.js');
      await watch(repoPath, interval.seconds, io);
      return 0;
    }
    case 'card': {
      const out = flagValue(rest, '--out', '-o');
      if (out === MISSING) {
        io.out('`--out`/`-o` needs a path, or `-` for stdout. Try: gitgotchi card -o card.svg');
        return 0;
      }
      const { basename } = await import('node:path');
      const { collectAndAdvance } = await import('./core/session.js');
      const { buildCardSvg, cardSeed } = await import('./share/card.js');
      const clock = Date.now;
      // A card is a check-in: collect fresh signals so it never shows stale vitals.
      const state = await collectAndAdvance(repoPath, { clock });
      const meta = { repoName: basename(repoPath), clock, seed: cardSeed(state) };

      if (out === '-') {
        io.out(buildCardSvg(state, meta));
        return 0;
      }
      const { exportCard } = await import('./share/export.js');
      const res = await exportCard(state, meta, { out, png: rest.includes('--png') });
      // Not `forEach(io.out)`: forEach also passes index and array, and the
      // default io is console.log, which happily prints all three.
      res.messages.forEach((message) => io.out(message));
      return 0;
    }
    case 'rename': {
      const name = rest[0];
      if (!name) {
        io.out('Usage: gitgotchi rename <name>');
        return 0;
      }
      const { renamePet } = await import('./commands.js');
      const pet = await renamePet(repoPath, name);
      io.out(`Your pet is now ${pet.name}.`);
      return 0;
    }
    case 'init': {
      const { initPet } = await import('./commands.js');
      const { createInterface } = await import('node:readline/promises');
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const ask = async (q: string, suggested: string) => rl.question(`${q} [${suggested}]: `);
      const pet = await initPet(repoPath, { ask }).finally(() => rl.close());
      io.out(`Say hi to ${pet.name}.`);
      return 0;
    }
    default:
      io.out(`Not sure what "${cmd}" means. Try: gitgotchi --help`);
      return 0;
  }
}

/** A flag was given but its value was another flag or the end of argv. */
const MISSING = Symbol('missing-flag-value');

function flagValue(args: string[], ...names: string[]): string | undefined | typeof MISSING {
  const i = args.findIndex((a) => names.includes(a));
  if (i < 0) return undefined;
  const value = args[i + 1];
  // `-` is a real value (stdout); any other leading dash is the next flag.
  return value === undefined || (value.startsWith('-') && value !== '-') ? MISSING : value;
}

const MIN_INTERVAL = 10;

function intervalOf(args: string[]): { seconds: number } | { error: string } {
  const raw = flagValue(args, '--interval', '-i');
  if (raw === MISSING)
    return { error: '`--interval`/`-i` needs a number of seconds, e.g. `-i 30`.' };
  if (raw === undefined) return { seconds: 60 };

  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return { error: `"${raw}" isn't a number of seconds. Try: gitgotchi watch -i 30` };
  }
  return { seconds: Math.max(MIN_INTERVAL, seconds) };
}

/**
 * True when this module is the process entry point — directly or through a bin
 * symlink (how npx/global installs launch it). Resolving argv[1]'s real path is
 * what makes the symlink case work; a bare URL compare silently no-ops there.
 */
export function isDirectRun(metaUrl: string, argv1: string | undefined): boolean {
  if (!argv1) return false;
  try {
    return metaUrl === pathToFileURL(realpathSync(argv1)).href;
  } catch {
    return false;
  }
}

// Run when invoked directly or through the bin symlink; stay silent when imported.
if (isDirectRun(import.meta.url, process.argv[1])) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      // Errors reaching the user are one friendly line, never a stack trace.
      console.log('Gitgotchi hit a snag and stepped back. Your repo is untouched.');
      if (process.env.GITGOTCHI_DEBUG) console.error(err);
      process.exitCode = 0;
    },
  );
}
