import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  store: new Map<string, string>(),
  issue: null as any,
  addComment: vi.fn(),
}));

vi.mock('@forge/kvs', () => ({
  kvs: {
    get: async (k: string) => h.store.get(k),
    set: async (k: string, v: string) => { h.store.set(k, v); },
    delete: async (k: string) => { h.store.delete(k); },
  },
}));
vi.mock('../src/chain/forge-jira', () => ({ ForgeJira: class { getIssue = async () => h.issue; addComment = h.addComment; } }));
vi.mock('../src/wiring', () => ({ scarService: () => ({ listForIncident: async () => [] }) }));

import { incidentResolved } from '../src/archivist/trigger';

const event = { issue: { key: 'OPS-1' }, changelog: { items: [{ field: 'status' }] } };
beforeEach(() => {
  h.store.clear();
  h.addComment.mockReset();
  h.issue = { issueType: 'Incident', status: 'Done', statusCategory: 'done' };
});

describe('incident-resolved trigger', () => {
  it('does not comment while the incident is still open', async () => {
    h.issue = { ...h.issue, status: 'In progress', statusCategory: 'indeterminate' };
    await incidentResolved(event);
    expect(h.addComment).not.toHaveBeenCalled();
  });
  it('comments once, however many times it fires', async () => {
    await incidentResolved(event);
    await incidentResolved(event);
    expect(h.addComment).toHaveBeenCalledTimes(1);
  });
  it('lets the next update retry when the comment fails', async () => {
    h.addComment.mockRejectedValueOnce(new Error('HTTP 403'));
    await expect(incidentResolved(event)).rejects.toThrow('HTTP 403');
    await incidentResolved(event);
    expect(h.addComment).toHaveBeenCalledTimes(2);
  });
});
