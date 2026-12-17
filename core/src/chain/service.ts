import { jiraIssueAri } from '../graph/ari';
import { GraphError, type GraphNode, type GraphReader } from '../graph/reader';
import type { ScarRecord } from '../scars/types';
import { confluencePageIdFromUrl, isIncidentType, type IssueInfo, type JiraPort } from './jira-port';

export type LinkKind = 'code' | 'jira-issue' | 'incident' | 'confluence-page' | 'person' | 'team' | 'other';
export type LinkSource = 'jira-rest' | 'graph' | 'kvs';

export interface ChainLink {
  kind: LinkKind;
  /** Stable identity: issue key, page id, accountId, team id, or `path:start-end`. */
  ref: string;
  title?: string;
  url?: string;
  /** How we got here, e.g. "OPS-42 relates to". */
  via?: string;
  sources: LinkSource[];
}

export interface ContextChain {
  root: string;
  incidents: string[];
  links: ChainLink[];
  scars: ScarRecord[];
  /** Missing or degraded links, written for a human. Never silently empty. */
  gaps: string[];
  graph: { enabled: boolean; queried: number; nodes: number };
}

export interface ChainDeps {
  jira: JiraPort;
  graph?: { reader: GraphReader; neighborsQueryKey: string };
  scarsForIncident: (incidentKey: string) => Promise<ScarRecord[]>;
}

const MAX_HYDRATE = 10;

/**
 * Builds the "why" chain around a Jira issue or incident:
 *   code (scars) <- incident -> linked issues -> Confluence pages -> people/teams
 * Jira REST (as user) gives the guaranteed spine; the Teamwork Graph adds and
 * confirms edges. Each link records which source(s) produced it.
 */
export class ContextChainService {
  constructor(private readonly deps: ChainDeps) {}

  async fromIssue(issueKey: string, cloudId: string): Promise<ContextChain> {
    const { jira } = this.deps;
    const links = new Map<string, ChainLink>();
    const gaps: string[] = [];
    const graphStats = { enabled: Boolean(this.deps.graph), queried: 0, nodes: 0 };
    const site = await jira.siteUrl();

    const add = (link: Omit<ChainLink, 'sources'>, source: LinkSource) => {
      const id = `${link.kind === 'incident' ? 'jira-issue' : link.kind}:${link.ref}`;
      const existing = links.get(id);
      if (existing) {
        if (!existing.sources.includes(source)) existing.sources.push(source);
        if (link.kind === 'incident') existing.kind = 'incident';
        existing.title ??= link.title;
        existing.url ??= link.url;
        return;
      }
      links.set(id, { ...link, sources: [source] });
    };
    const addIssue = (i: { key: string; summary: string; issueType: string }, via?: string, source: LinkSource = 'jira-rest') =>
      add({ kind: isIncidentType(i.issueType) ? 'incident' : 'jira-issue', ref: i.key, title: i.summary, url: `${site}/browse/${i.key}`, via }, source);
    const addPeople = (i: IssueInfo) => {
      for (const p of [i.assignee, i.reporter]) {
        if (p) add({ kind: 'person', ref: p.accountId, title: p.displayName, via: `${i.key} ${p === i.assignee ? 'assignee' : 'reporter'}` }, 'jira-rest');
      }
    };

    // 1. Root issue and its direct links
    const root = await jira.getIssue(issueKey);
    if (!root) throw new Error(`Issue ${issueKey} not found or not visible to you`);
    addIssue(root);
    addPeople(root);
    for (const l of root.links) addIssue(l, `${root.key} ${l.linkType}`);

    // 2. Incidents: the root itself, or incidents linked to it (one more hop for their links)
    const incidents: IssueInfo[] = isIncidentType(root.issueType) ? [root] : [];
    for (const l of root.links.filter((x) => isIncidentType(x.issueType)).slice(0, MAX_HYDRATE)) {
      const inc = await jira.getIssue(l.key);
      if (!inc) continue;
      incidents.push(inc);
      addPeople(inc);
      for (const l2 of inc.links) addIssue(l2, `${inc.key} ${l2.linkType}`);
    }
    if (incidents.length === 0) gaps.push(`No incident linked to ${root.key}.`);

    // 3. Confluence pages via Jira remote links (postmortems, ADRs)
    const remoteSources = [root, ...incidents.filter((i) => i.key !== root.key)];
    for (const issue of remoteSources) {
      for (const rl of await jira.getRemoteLinks(issue.key)) {
        const pageId = confluencePageIdFromUrl(rl.url);
        if (pageId || rl.applicationType === 'com.atlassian.confluence' || rl.url.includes('/wiki/')) {
          add({ kind: 'confluence-page', ref: pageId ?? rl.url, title: rl.title, url: rl.url, via: `${issue.key} remote link` }, 'jira-rest');
        }
      }
    }

    // 4. Teamwork Graph: one-hop neighbours of the root and each incident
    if (this.deps.graph) {
      const { reader, neighborsQueryKey } = this.deps.graph;
      const starts = [root, ...incidents.filter((i) => i.key !== root.key)];
      const toHydrate: GraphNode[] = [];
      for (const issue of starts) {
        try {
          const nodes = await reader.runPersisted(neighborsQueryKey, { ari: jiraIssueAri(cloudId, issue.id) });
          graphStats.queried++;
          graphStats.nodes += nodes.length;
          if (nodes.length === 0) gaps.push(`Teamwork Graph returned nothing around ${issue.key}. Check read:graph:* scopes and admin grant.`);
          for (const n of nodes) {
            const via = `${issue.key} (graph)`;
            if (n.kind === 'confluence-page') add({ kind: 'confluence-page', ref: n.id, url: `${site}/wiki/pages/viewpage.action?pageId=${n.id}`, via }, 'graph');
            else if (n.kind === 'person') add({ kind: 'person', ref: n.id, via }, 'graph');
            else if (n.kind === 'team') add({ kind: 'team', ref: n.id, via }, 'graph');
            else if (n.kind === 'jira-issue') toHydrate.push(n);
            else add({ kind: 'other', ref: n.ari, title: n.typename, via }, 'graph');
          }
        } catch (e) {
          gaps.push(e instanceof GraphError ? `${e.message}${e.retryable ? ' (query still propagating; retry in a minute)' : ''}` : `Graph error: ${(e as Error).message}`);
        }
      }
      for (const n of toHydrate.slice(0, MAX_HYDRATE)) {
        const issue = await jira.getIssue(n.id);
        if (issue) addIssue(issue, 'graph neighbour', 'graph');
      }
    } else {
      gaps.push('Teamwork Graph not configured (set TWG_Q_NEIGHBORS after registering the query).');
    }

    // 5. Code: scars recorded for these incidents
    const scars: ScarRecord[] = [];
    for (const inc of incidents) scars.push(...await this.deps.scarsForIncident(inc.key));
    for (const s of scars) {
      const a = s.anchor;
      add({
        kind: 'code',
        ref: `${a.path}:${a.startLine}-${a.endLine}`,
        title: s.rule,
        url: `https://bitbucket.org/${a.repo.workspace}/${a.repo.slug}/src/${a.commit ?? 'HEAD'}/${a.path}#lines-${a.startLine}:${a.endLine}`,
        via: `scar ${s.id} (${s.injury.incidentKey})`,
      }, 'kvs');
    }
    if (incidents.length && scars.length === 0) gaps.push(`No scar captured yet for ${incidents.map((i) => i.key).join(', ')}. The Archivist creates one when the incident closes.`);

    return { root: root.key, incidents: incidents.map((i) => i.key), links: [...links.values()], scars, gaps, graph: graphStats };
  }
}
