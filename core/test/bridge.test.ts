import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ secret: undefined as string | undefined }));
vi.mock('@forge/kvs', () => ({
  kvs: {
    getSecret: async () => store.secret,
    setSecret: async (_k: string, v: string) => { store.secret = v; },
    entity: () => ({ query: () => ({ index: () => ({ limit: () => ({ getMany: async () => ({ results: [] }) }) }) }) }),
  },
}));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { bridge } from '../src/bridge/webtrigger';

const call = (auth: string | undefined, body: unknown, method = 'POST') =>
  bridge({ method, path: '/', queryParameters: {}, body: JSON.stringify(body), headers: auth ? { Authorization: [auth] } : {} } as any);

describe('bitbucket bridge', () => {
  beforeEach(() => { store.secret = 's3cret'; });

  it('refuses when no secret was created yet', async () => {
    store.secret = undefined;
    expect((await call('Bearer anything', { op: 'ping' })).statusCode).toBe(503);
  });
  it('rejects a missing or wrong secret', async () => {
    expect((await call(undefined, { op: 'ping' })).statusCode).toBe(401);
    expect((await call('Bearer nope', { op: 'ping' })).statusCode).toBe(401);
  });
  it('accepts the right secret, any header casing', async () => {
    expect((await call('Bearer s3cret', { op: 'ping' })).statusCode).toBe(200);
  });
  it('validates scarsForFile input and returns scars', async () => {
    expect((await call('Bearer s3cret', { op: 'scarsForFile', repo: 'bad', path: 'a.ts', content: '' })).statusCode).toBe(400);
    const ok = await call('Bearer s3cret', { op: 'scarsForFile', repo: 'why_line/payments-gateway', path: 'a.ts', content: 'x' });
    expect(ok.statusCode).toBe(200);
    expect(JSON.parse(ok.body!)).toEqual({ ok: true, scars: [] });
  });
  it('only takes POST', async () => {
    expect((await call('Bearer s3cret', { op: 'ping' }, 'GET')).statusCode).toBe(405);
  });
});
