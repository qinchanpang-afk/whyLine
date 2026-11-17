import api, { route } from '@forge/api';
import type { IssueInfo, JiraPort, RemoteLinkInfo } from './jira-port';

const FIELDS = 'summary,status,issuetype,priority,assignee,reporter,issuelinks';

/** Jira REST as the current user, so the chain never shows what the user can't see. */
export class ForgeJira implements JiraPort {
  private site?: string;

  async siteUrl() {
    if (!this.site) {
      const res = await api.asUser().requestJira(route`/rest/api/3/serverInfo`);
      this.site = ((await res.json()).baseUrl as string).replace(/\/+$/, '');
    }
    return this.site;
  }

  async getIssue(keyOrId: string): Promise<IssueInfo | null> {
    const res = await api.asUser().requestJira(route`/rest/api/3/issue/${keyOrId}?fields=${FIELDS}`);
    if (res.status === 404 || res.status === 403) return null;
    if (!res.ok) throw new Error(`Jira issue ${keyOrId}: HTTP ${res.status}`);
    const i = await res.json();
    const f = i.fields;
    return {
      id: i.id,
      key: i.key,
      summary: f.summary,
      issueType: f.issuetype?.name ?? '',
      status: f.status?.name ?? '',
      statusCategory: f.status?.statusCategory?.key,
      priority: f.priority?.name,
      assignee: f.assignee ? { accountId: f.assignee.accountId, displayName: f.assignee.displayName } : undefined,
      reporter: f.reporter ? { accountId: f.reporter.accountId, displayName: f.reporter.displayName } : undefined,
      links: (f.issuelinks ?? []).map((l: any) => {
        const other = l.outwardIssue ?? l.inwardIssue;
        return {
          id: other.id,
          key: other.key,
          summary: other.fields?.summary ?? '',
          issueType: other.fields?.issuetype?.name ?? '',
          statusCategory: other.fields?.status?.statusCategory?.key,
          linkType: (l.outwardIssue ? l.type?.outward : l.type?.inward) ?? l.type?.name ?? 'relates to',
        };
      }),
    };
  }

  async getRemoteLinks(key: string): Promise<RemoteLinkInfo[]> {
    const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/remotelink`);
    if (!res.ok) return [];
    const links = (await res.json()) as any[];
    return links.map((l) => ({ url: l.object?.url, title: l.object?.title ?? l.object?.url, applicationType: l.application?.type }))
      .filter((l) => typeof l.url === 'string');
  }
}
