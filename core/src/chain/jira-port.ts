export interface IssueLinkInfo {
  id: string;
  key: string;
  summary: string;
  issueType: string;
  statusCategory?: string;
  linkType: string;
}

export interface IssueInfo {
  id: string;
  key: string;
  summary: string;
  issueType: string;
  status: string;
  statusCategory?: string;
  priority?: string;
  assignee?: { accountId: string; displayName?: string };
  reporter?: { accountId: string; displayName?: string };
  links: IssueLinkInfo[];
  /** Raw ADF description, when requested. */
  description?: unknown;
  resolutionDate?: string;
}

export interface RemoteLinkInfo {
  url: string;
  title: string;
  applicationType?: string;
}

/** What the context chain needs from Jira. Implemented over requestJira (as user) in forge-jira.ts. */
export interface JiraPort {
  siteUrl(): Promise<string>;
  getIssue(keyOrId: string): Promise<IssueInfo | null>;
  getRemoteLinks(key: string): Promise<RemoteLinkInfo[]>;
}

export const isIncidentType = (issueType: string) => /incident/i.test(issueType);

export function confluencePageIdFromUrl(url: string): string | null {
  const m = /[?&]pageId=(\d+)/.exec(url) ?? /\/pages\/(\d+)(?:\/|$)/.exec(url);
  return m ? m[1] : null;
}
