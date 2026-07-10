import { describe, expect, it, vi } from 'vitest';
import { collectCi, type CiDeps } from '../src/collectors/ci.js';

const slug = { owner: 'octo', repo: 'gitgotchi' };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** Mock fetch that serves a default branch and a list of workflow runs. */
function mockFetch(runs: Array<{ conclusion: string | null }>, opts: { runsStatus?: number } = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/actions/runs')) {
      if (opts.runsStatus && opts.runsStatus >= 400) return jsonResponse(opts.runsStatus, {});
      return jsonResponse(200, { total_count: runs.length, workflow_runs: runs });
    }
    // repos.get → default branch
    return jsonResponse(200, { default_branch: 'main' });
  });
}

function deps(over: Partial<CiDeps>): CiDeps {
  return {
    token: async () => 'tok',
    slug: async () => slug,
    fetch: mockFetch([]) as unknown as typeof fetch,
    ...over,
  };
}

describe('collectCi', () => {
  it('latest run success → success, failStreak 0', async () => {
    const ci = await collectCi(
      '/x',
      deps({ fetch: mockFetch([{ conclusion: 'success' }]) as unknown as typeof fetch }),
    );
    expect(ci).toEqual({ lastRun: 'success', failStreak: 0 });
  });

  it('runs [fail, fail, success] newest-first → failStreak 2', async () => {
    const fetch = mockFetch([
      { conclusion: 'failure' },
      { conclusion: 'failure' },
      { conclusion: 'success' },
    ]);
    const ci = await collectCi('/x', deps({ fetch: fetch as unknown as typeof fetch }));
    expect(ci).toEqual({ lastRun: 'failure', failStreak: 2 });
  });

  it('cancelled latest → lastRun cancelled, streak skips cancelled runs', async () => {
    const fetch = mockFetch([
      { conclusion: 'cancelled' },
      { conclusion: 'failure' },
      { conclusion: 'failure' },
      { conclusion: 'success' },
    ]);
    const ci = await collectCi('/x', deps({ fetch: fetch as unknown as typeof fetch }));
    expect(ci).toEqual({ lastRun: 'cancelled', failStreak: 2 });
  });

  it('403 rate limit → null', async () => {
    const fetch = mockFetch([{ conclusion: 'success' }], { runsStatus: 403 });
    expect(await collectCi('/x', deps({ fetch: fetch as unknown as typeof fetch }))).toBeNull();
  });

  it('network error → null', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await collectCi('/x', deps({ fetch: fetch as unknown as typeof fetch }))).toBeNull();
  });

  it('repo with no workflow runs → null', async () => {
    const ci = await collectCi('/x', deps({ fetch: mockFetch([]) as unknown as typeof fetch }));
    expect(ci).toBeNull();
  });

  it('no token → null without any HTTP call', async () => {
    const fetch = vi.fn();
    const ci = await collectCi(
      '/x',
      deps({ token: async () => null, fetch: fetch as unknown as typeof fetch }),
    );
    expect(ci).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('no remote slug → null without any HTTP call', async () => {
    const fetch = vi.fn();
    const ci = await collectCi(
      '/x',
      deps({ slug: async () => null, fetch: fetch as unknown as typeof fetch }),
    );
    expect(ci).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
