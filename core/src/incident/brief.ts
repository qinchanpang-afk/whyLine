import type { Evidence, Injury } from '../scars/types';
import { confluencePageIdFromUrl, isIncidentType, type JiraPort } from '../chain/jira-port';

/** What the Archivist and the MCP tools know about an incident, from Jira and Confluence. */
export interface IncidentBrief {
  key: string;
  url: string;
  summary: string;
  status: string;
  resolved: boolean;
  isIncident: boolean;
  /** accountIds of the assignee and reporter. */
  participants: string[];
  injury: Injury;
  rootCause?: string;
  resolution?: string;
  related: Array<{ key: string; summary: string; url: string; linkType: string }>;
  documents: Array<{ title: string; url: string; excerpt?: string }>;
  /** Inline code found in the incident and its documents: candidate lines for a scar. */
  codeHints: string[];
}

export interface ConfluencePort {
  /** Page body as storage-format XHTML, or null when not visible. */
  pageStorage(pageId: string): Promise<string | null>;
}

/** Flattens ADF to text. Headings become `## ` lines; inline code marks are collected. */
export function adfToText(adf: unknown): { text: string; code: string[] } {
  const code: string[] = [];
  const walk = (n: any): string => {
    if (!n || typeof n !== 'object') return '';
    if (n.type === 'text') {
      if (n.marks?.some((m: any) => m.type === 'code')) code.push(n.text);
      return n.text ?? '';
    }
    const inner = (n.content ?? []).map(walk).join('');
    switch (n.type) {
      case 'heading': return `\n## ${inner}\n`;
      case 'paragraph': return `${inner}\n`;
      case 'listItem': return `- ${inner.trim()}\n`;
      case 'codeBlock': code.push(inner); return `${inner}\n`;
      case 'hardBreak': return '\n';
      default: return inner;
    }
  };
  return { text: walk(adf).replace(/\n{3,}/g, '\n\n').trim(), code };
}

/** Body of the `## <heading>` section whose title matches. */
export function section(text: string, heading: RegExp): string | undefined {
  const parts = text.split(/^## /m);
  const hit = parts.find((p) => heading.test(p.split('\n', 1)[0]));
  const body = hit?.split('\n').slice(1).join('\n').trim();
  return body || undefined;
}

/** Duration, cost and priority from the incident text ("Duration: 3 hours", "Cost: $40,000"). */
export function parseImpact(text: string, summary: string, priorityName?: string): Omit<Injury, 'incidentKey'> {
  const out: Omit<Injury, 'incidentKey'> = {};
  const p = /\bP([1-5])\b/.exec(summary) ?? /\bP([1-5])\b/.exec(priorityName ?? '');
  if (p) out.priority = `P${p[1]}` as Injury['priority'];
  const d = /Duration:\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|h\b|minutes?|mins?)/i.exec(text);
  if (d) out.downtimeMinutes = Math.round(Number(d[1]) * (/^h/i.test(d[2]) ? 60 : 1));
  const c = /Cost:\s*\$\s?([\d,]+(?:\.\d+)?)/i.exec(text);
  const impact = section(text, /^impact/i);
  if (c || impact) {
    out.impact = {
      ...(c ? { amount: Number(c[1].replace(/,/g, '')), currency: 'USD' } : {}),
      ...(impact ? { description: impact.slice(0, 500) } : {}),
    };
  }
  return out;
}

/** Storage XHTML to plain text plus the contents of <code> elements. */
export function storageToText(xhtml: string): { text: string; code: string[] } {
  const decode = (s: string) => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const code = [...xhtml.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, '')));
  const text = decode(xhtml.replace(/<\/(p|h\d|li|tr)>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
  return { text, code };
}

export async function buildBrief(jira: JiraPort, confluence: ConfluencePort | undefined, key: string): Promise<IncidentBrief | null> {
  const issue = await jira.getIssue(key);
  if (!issue) return null;
  const site = await jira.siteUrl();
  const { text, code } = adfToText(issue.description);
  const codeHints = new Set(code.map((c) => c.trim()).filter(Boolean));

  const documents: IncidentBrief['documents'] = [];
  for (const rl of await jira.getRemoteLinks(issue.key)) {
    const pageId = confluencePageIdFromUrl(rl.url);
    if (!pageId && !rl.url.includes('/wiki/')) continue;
    const storage = pageId && confluence ? await confluence.pageStorage(pageId).catch(() => null) : null;
    const page = storage ? storageToText(storage) : undefined;
    page?.code.forEach((c) => c.trim() && codeHints.add(c.trim()));
    documents.push({ title: rl.title, url: rl.url, ...(page ? { excerpt: page.text.slice(0, 1200) } : {}) });
  }

  return {
    key: issue.key,
    url: `${site}/browse/${issue.key}`,
    summary: issue.summary,
    status: issue.status,
    resolved: issue.statusCategory === 'done',
    isIncident: isIncidentType(issue.issueType),
    participants: [issue.assignee?.accountId, issue.reporter?.accountId].filter((a): a is string => Boolean(a)),
    injury: {
      incidentKey: issue.key,
      ...parseImpact(text, issue.summary, issue.priority),
      ...(issue.resolutionDate ? { resolvedAt: new Date(issue.resolutionDate).toISOString() } : {}),
    },
    rootCause: section(text, /^(summary|root cause|cause)/i),
    resolution: section(text, /^resolution/i),
    related: issue.links.map((l) => ({ key: l.key, summary: l.summary, url: `${site}/browse/${l.key}`, linkType: l.linkType })),
    documents,
    codeHints: [...codeHints].slice(0, 20),
  };
}

/** Evidence entries for a scar: the incident, its related issues and documents. */
export function briefEvidence(b: IncidentBrief): Evidence[] {
  return [
    { kind: 'jira-issue', ref: b.key, url: b.url, title: b.summary },
    ...b.related.slice(0, 15).map((r): Evidence => ({ kind: 'jira-issue', ref: r.key, url: r.url, title: r.summary })),
    ...b.documents.slice(0, 10).map((d): Evidence => ({
      kind: 'confluence-page', ref: confluencePageIdFromUrl(d.url) ?? d.url, url: d.url, title: d.title,
      ...(d.excerpt ? { excerpt: d.excerpt.slice(0, 600) } : {}),
    })),
  ];
}
