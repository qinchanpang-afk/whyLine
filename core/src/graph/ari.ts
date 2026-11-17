// Atlassian Resource Identifier helpers.
// ari:cloud:jira:<cloudId>:issue/<issueId>
// ari:cloud:confluence:<cloudId>:page/<pageId>
// ari:cloud:identity::user/<accountId>
// ari:cloud:identity::team/<teamId>

export type AriKind = 'jira-issue' | 'confluence-page' | 'person' | 'team' | 'other';

export interface ParsedAri {
  kind: AriKind;
  id: string;
  ari: string;
}

const PATTERNS: Array<[AriKind, RegExp]> = [
  ['jira-issue', /^ari:cloud:jira:[^:]*:issue\/(\d+)$/],
  ['confluence-page', /^ari:cloud:confluence:[^:]*:(?:page|blogpost)\/(\d+)$/],
  ['person', /^ari:cloud:identity::user\/(.+)$/],
  ['team', /^ari:cloud:identity::team\/(.+)$/],
];

export function parseAri(ari: string): ParsedAri {
  for (const [kind, re] of PATTERNS) {
    const m = re.exec(ari);
    if (m) return { kind, id: m[1], ari };
  }
  return { kind: 'other', id: ari, ari };
}

export const jiraIssueAri = (cloudId: string, issueId: string) => `ari:cloud:jira:${cloudId}:issue/${issueId}`;
export const userAri = (accountId: string) => `ari:cloud:identity::user/${accountId}`;
