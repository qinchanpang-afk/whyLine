import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  admin: false,
  brief: null as any,
}));

vi.mock('../src/chain/forge-jira', () => ({ ForgeJira: class { isAdmin = async () => h.admin; } }));
vi.mock('../src/incident/forge-confluence', () => ({ ForgeConfluence: class {} }));
vi.mock('../src/incident/brief', async (orig) => ({ ...(await orig<object>()), buildBrief: async () => h.brief }));
vi.mock('../src/graph/writer', () => ({ pushScar: async (s: any) => s.graph, removeScar: async () => undefined }));
vi.mock('../src/wiring', async () => {
  const { ScarService } = await import('../src/scars/service');
  const { MemoryScarRepository } = await import('../src/scars/repository');
  const service = new ScarService(new MemoryScarRepository());
  return { scarService: () => service };
});

import { retireScar, saveScar } from '../src/rovo/actions';
import { handler as adminHandler } from '../src/admin/resolver';
import { scarService } from '../src/wiring';

const brief = (participants: string[]) => ({
  key: 'OPS-1', url: 'https://x/browse/OPS-1', summary: 'P1: double charge', status: 'Done', resolved: true, isIncident: true,
  participants, injury: { incidentKey: 'OPS-1', priority: 'P1' }, related: [], documents: [], codeHints: [],
});
let n = 0;
const save = (accountId: string, extra: Record<string, unknown> = {}) =>
  saveScar({ incidentKey: 'OPS-1', repo: 'w/r', path: `a${n++}.ts`, lineText: 'await sleep(200);', rule: 'Keep it', startLine: 5, context: { accountId }, ...extra }) as Promise<any>;

beforeEach(() => { h.admin = false; h.brief = brief(['acc-owner']); });

describe('save-scar limits and permission', () => {
  it('rejects a huge startLine before building anything', async () => {
    expect((await save('acc-owner', { startLine: 2_000_000_000 })).error).toMatch(/startLine/);
  });
  it('refuses a user who is not on the incident and not an admin', async () => {
    expect((await save('acc-stranger')).error).toMatch(/assignee or reporter/);
  });
  it('lets the assignee or reporter save', async () => {
    expect((await save('acc-owner')).status).toBe('created');
  });
  it('lets a Jira admin save for any incident', async () => {
    h.admin = true;
    expect((await save('acc-admin')).status).toBe('created');
  });
});

describe('retire-scar', () => {
  it('is admin only', async () => {
    const created = await save('acc-owner');
    expect(((await retireScar({ scarId: created.scar.id })) as any).error).toMatch(/administrators/);
  });
  it('hides the scar from line lookups once retired', async () => {
    const created = await save('acc-owner');
    const where = { workspace: 'w', slug: 'r' };
    expect(await scarService().findForLines(where, created.scar.path, 1, 100)).toHaveLength(1);
    h.admin = true;
    expect(((await retireScar({ scarId: created.scar.id })) as any).status).toBe('retired');
    expect(await scarService().findForLines(where, created.scar.path, 1, 100)).toHaveLength(0);
  });
  it('says so when the id is unknown', async () => {
    h.admin = true;
    expect(((await retireScar({ scarId: 'scar_nope' })) as any).error).toMatch(/No scar/);
  });
});

describe('admin page resolvers', () => {
  const call = (functionKey: string, payload: unknown = {}) => (adminHandler as any)({ call: { functionKey, payload }, context: { accountId: 'u' } });
  it('give a non-admin neither the bridge secret nor scar tools', async () => {
    expect(await call('getSettings')).toEqual({ ok: false, error: expect.stringMatching(/administrators/) });
    expect(await call('rotateSecret')).toMatchObject({ ok: false });
    expect(await call('listScars', { incidentKey: 'OPS-1' })).toMatchObject({ error: expect.any(String) });
    expect(await call('resyncGraph')).toMatchObject({ error: expect.any(String) });
    expect(await call('retireScar', { scarId: 'scar_x' })).toMatchObject({ error: expect.stringMatching(/administrators/) });
  });
});
