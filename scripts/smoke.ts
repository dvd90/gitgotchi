// Manual smoke test: print the RepoSignals collected from a given repo
// (defaults to cwd). Run: npx tsx scripts/smoke.ts [path]
import { collectSignals } from '../src/collectors/index.js';

const path = process.argv[2] ?? process.cwd();
const signals = await collectSignals(path);
console.log(JSON.stringify(signals, null, 2));
