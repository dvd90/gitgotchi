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
  gitgotchi --version     print the version
  gitgotchi --help        show this help

Your pet reflects the repo: fresh commits feed it, failing CI makes it
sick, stale branches make it lonely. It never blocks and never nags.`;

export interface Io {
  out: (line: string) => void;
}

/** Parse args and dispatch. Never exits non-zero (ambient principle). */
export async function main(argv: string[], io: Io = { out: console.log }): Promise<number> {
  const [cmd, ...rest] = argv;

  if (cmd === '--version' || cmd === '-v') {
    io.out(pkg.version);
    return 0;
  }
  if (cmd === '--help' || cmd === '-h') {
    io.out(HELP);
    return 0;
  }

  const repoPath = process.cwd();
  if (cmd === '--json') {
    const { jsonDump } = await import('./commands.js');
    io.out(JSON.stringify(await jsonDump(repoPath)));
    return 0;
  }

  switch (cmd) {
    case undefined:
    case 'status': {
      const { oneShot } = await import('./ui/launch.js');
      await oneShot(repoPath);
      return 0;
    }
    case 'watch': {
      const { watch } = await import('./ui/launch.js');
      await watch(repoPath, intervalOf(rest));
      return 0;
    }
    case 'card': {
      const { basename } = await import('node:path');
      const { load } = await import('./state/store.js');
      const { exportCard } = await import('./share/export.js');
      const clock = Date.now;
      const state = await load(repoPath, clock);
      const res = await exportCard(
        state,
        { repoName: basename(repoPath), clock, seed: state.history.at(-1)?.timestamp ?? 0 },
        { out: outOf(rest), png: rest.includes('--png') },
      );
      res.messages.forEach(io.out);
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

function intervalOf(args: string[]): number {
  const i = args.findIndex((a) => a === '--interval' || a === '-i');
  const raw = i >= 0 ? Number(args[i + 1]) : 60;
  return Number.isFinite(raw) && raw > 0 ? raw : 60;
}

function outOf(args: string[]): string | undefined {
  const i = args.findIndex((a) => a === '--out' || a === '-o');
  return i >= 0 ? args[i + 1] : undefined;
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
