import { describe, expect, it } from 'vitest';
import { ContextChainService } from '../src/chain/service';
import type { IssueInfo, JiraPort, RemoteLinkInfo } from '../src/chain/jira-port';
import { GraphReader, type TwgTransport } from '../src/graph/reader';
import { parseAri } from '../src/graph/ari';
import type { ScarRecord } from '../src/scars/types';

const SITE = 'https://lumen.atlassian.net';
const CLOUD = 'cloud-1';

const issues: Record<string, IssueInfo> = {
  'OPS-1': {
    id: '1001', key: 'OPS-1', summary: 'P1: Double card captures', issueType: '[System] Incident', status: 'Open',
    assignee: { accountId: 'acc-oncall', displayName: 'On-call' }, reporter: { accountId: 'acc-lead' },
    links: [
      { id: '2012', key: 'PAY-12', summary: 'Add 200 ms backoff', issueType: 'Bug', linkType: 'relates to' },
      { id: '2018', key: 'PAY-18', summary: 'Idempotency keys', issueType: 'Story', linkType: 'relates to' },
    ],
  },
  'PAY-12': {
    id: '2012', key: 'PAY-12', summary: 'Add 200 ms backoff', issueType: 'Bug', status: 'Done',
    links: [{ id: '1001', key: 'OPS-1', summary: 'P1: Double card captures', issueType: '[System] Incident', linkType: 'relates to' }],
  },
  '2099': { id: '2099', key: 'PAY-99', summary: 'Found only via graph', issueType: 'Task', status: 'Open', links: [] },
};
const remote: Record<string, RemoteLinkInfo[]> = {
  'OPS-1': [{ url: `${SITE}/wiki/spaces/ENG/pages/555/Postmortem`, title: 'Postmortem: double captures', applicationType: 'com.atlassian.confluence' }],
};

const jira: JiraPort = {
  siteUrl: async () => SITE,
  getIssue: async (k) => issues[k] ?? null,
  getRemoteLinks: async (k) => remote[k] ?? [],
};

const scar = {
  id: 'scar_X', rule: 'Keep the 200 ms delay', injury: { incidentKey: 'OPS-1' },
  anchor: { repo: { workspace: 'lumen', slug: 'payments-gateway', uuid: '{x}' }, path: 'src/ledger/capture.ts', commit: 'c'.repeat(40), startLine: 42, endLine: 42 },
} as unknown as ScarRecord;

function graphReturning(ids: string[], extra: Partial<{ errors: any[] }> = {}): TwgTransport {
  return async (_q, vars) => ({
    status: 200,
    json: async () => {
      if (extra.errors) return { errors: extra.errors };
      const hit = (vars.queryParams as any).ari.endsWith('/1001');
      const nodes = ids.map((id) => ({ id, data: { __typename: 'X' } }));
      return {
        data: {
          customQuery: {
            edges: hit ? [{ node: { columns: [{ key: 'neighbor', value: { __typename: 'CypherQueryResultListNode', nodes } }] } }] : [],
            pageInfo: { hasNextPage: false },
          },
        },
      };
    },
  });
}

describe('ContextChainService', () => {
  it('builds incident -> issues -> page -> people -> code from Jira + KVS without graph', async () => {
    const svc = new ContextChainService({ jira, scarsForIncident: async (k) => (k === 'OPS-1' ? [scar] : []) });
    const chain = await svc.fromIssue('PAY-12', CLOUD);
    expect(chain.incidents).toEqual(['OPS-1']);
    const kinds = chain.links.map((l) => `${l.kind}:${l.ref}`);
    expect(kinds).toEqual(expect.arrayContaining([
      'jira-issue:PAY-12', 'incident:OPS-1', 'jira-issue:PAY-18', 'confluence-page:555', 'person:acc-oncall', 'code:src/ledger/capture.ts:42-42',
    ]));
    expect(chain.gaps.some((g) => g.includes('not configured'))).toBe(true);
  });

  it('merges graph edges with Jira edges and hydrates graph-only issues', async () => {
    const transport = graphReturning([
      'ari:cloud:confluence:cloud-1:page/555',
      'ari:cloud:identity::team/payments',
      `ari:cloud:jira:${CLOUD}:issue/2099`,
    ]);
    const svc = new ContextChainService({
      jira, graph: { reader: new GraphReader(transport), neighborsQueryKey: 'qk' }, scarsForIncident: async () => [scar],
    });
    const chain = await svc.fromIssue('OPS-1', CLOUD);
    const page = chain.links.find((l) => l.kind === 'confluence-page')!;
    expect(page.sources.sort()).toEqual(['graph', 'jira-rest']);
    expect(chain.links.find((l) => l.ref === 'payments')?.kind).toBe('team');
    expect(chain.links.find((l) => l.ref === 'PAY-99')?.sources).toEqual(['graph']);
    expect(chain.graph).toEqual({ enabled: true, queried: 1, nodes: 3 });
  });

  it('turns a 200-with-errors graph response into a visible gap', async () => {
    const svc = new ContextChainService({
      jira,
      graph: { reader: new GraphReader(graphReturning([], { errors: [{ message: 'not found', extensions: { errorType: 'QUERY_NOT_FOUND' } }] })), neighborsQueryKey: 'qk' },
      scarsForIncident: async () => [],
    });
    const chain = await svc.fromIssue('OPS-1', CLOUD);
    expect(chain.gaps.join(' ')).toMatch(/propagating/);
    expect(chain.gaps.join(' ')).toMatch(/No scar captured yet/);
  });

  it('flags an empty graph answer instead of hiding it', async () => {
    const svc = new ContextChainService({
      jira, graph: { reader: new GraphReader(graphReturning([])), neighborsQueryKey: 'qk' }, scarsForIncident: async () => [],
    });
    const chain = await svc.fromIssue('OPS-1', CLOUD);
    expect(chain.gaps.join(' ')).toMatch(/returned nothing around OPS-1/);
  });
});

describe('parseAri', () => {
  it('classifies the ARIs the chain uses', () => {
    expect(parseAri('ari:cloud:jira:abc:issue/10001')).toMatchObject({ kind: 'jira-issue', id: '10001' });
    expect(parseAri('ari:cloud:confluence:abc:page/77')).toMatchObject({ kind: 'confluence-page', id: '77' });
    expect(parseAri('ari:cloud:identity::user/557058:abc')).toMatchObject({ kind: 'person', id: '557058:abc' });
    expect(parseAri('ari:cloud:bitbucket::repository/x').kind).toBe('other');
  });
});
