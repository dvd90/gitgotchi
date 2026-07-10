import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectTodos } from '../src/collectors/todos.js';
import { makeRepo, type Fixture } from './helpers/repo.js';

describe('collectTodos', () => {
  const fixtures: Fixture[] = [];
  const track = (f: Fixture) => (fixtures.push(f), f);
  afterEach(async () => {
    await Promise.all(fixtures.splice(0).map((f) => f.cleanup()));
  });

  it('counts each marker exactly', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.ts', '// TODO: one\n/* TODO two */\n// FIXME: three\n');
    await repo.write('b.ts', '// HACK: hacky\n');
    const todos = await collectTodos(repo.path);
    expect(todos).toEqual({ todo: 2, fixme: 1, hack: 1 });
  });

  it('ignores markers inside node_modules and .gitgotchi', async () => {
    const repo = track(await makeRepo());
    await mkdir(join(repo.path, 'node_modules', 'pkg'), { recursive: true });
    await writeFile(join(repo.path, 'node_modules', 'pkg', 'i.js'), '// TODO dep\n');
    await mkdir(join(repo.path, '.gitgotchi'), { recursive: true });
    await writeFile(join(repo.path, '.gitgotchi', 'state.json'), '// TODO state\n');
    await repo.write('real.ts', '// TODO real\n');
    const todos = await collectTodos(repo.path);
    expect(todos).toEqual({ todo: 1, fixme: 0, hack: 0 });
  });

  it('ignores binary files containing the bytes TODO', async () => {
    const repo = track(await makeRepo());
    await writeFile(join(repo.path, 'blob.bin'), Buffer.from([0x00, 0x54, 0x4f, 0x44, 0x4f, 0x00]));
    await repo.write('real.ts', '// FIXME real\n');
    const todos = await collectTodos(repo.path);
    expect(todos).toEqual({ todo: 0, fixme: 1, hack: 0 });
  });

  it('counts case-insensitively with word boundaries', async () => {
    const repo = track(await makeRepo());
    await repo.write('a.ts', '// todo: lower\n// notahack here\nconst todos = 1;\n');
    const todos = await collectTodos(repo.path);
    // "todo:" counts; "notahack" and "todos" do not (word boundary).
    expect(todos).toEqual({ todo: 1, fixme: 0, hack: 0 });
  });

  it('ignores files matched by .gitignore', async () => {
    const repo = track(await makeRepo());
    await repo.write('.gitignore', 'secret.ts\n');
    await repo.write('secret.ts', '// TODO secret\n');
    await repo.write('public.ts', '// TODO public\n');
    const todos = await collectTodos(repo.path);
    expect(todos).toEqual({ todo: 1, fixme: 0, hack: 0 });
  });

  it('returns zeros for a non-git path without throwing', async () => {
    expect(await collectTodos('/nonexistent-gitgotchi-path')).toEqual({
      todo: 0,
      fixme: 0,
      hack: 0,
    });
  });
});
