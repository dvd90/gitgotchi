#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ../package.json resolves the same from src/cli.ts (tsx) and dist/cli.js.
const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

const HELP = `gitgotchi — a codebase Tamagotchi in your terminal.

Usage:
  gitgotchi            meet your pet (one-shot status)
  gitgotchi --version  print the version
  gitgotchi --help     show this help`;

export function run(argv: string[]): number {
  const arg = argv[0];
  if (arg === '--version' || arg === '-v') {
    console.log(pkg.version);
    return 0;
  }
  if (arg === '--help' || arg === '-h' || arg === undefined) {
    console.log(HELP);
    return 0;
  }
  // Ambient principle: never exit non-zero, never lecture.
  console.log(`Not sure what "${arg}" means. Try: gitgotchi --help`);
  return 0;
}

// Only run when invoked directly, not when imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run(process.argv.slice(2));
}
