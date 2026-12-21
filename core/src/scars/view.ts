import type { ScarHit } from './service';
import type { ScarRecord } from './types';

/** The flat shape every surface (bridge, MCP, Rovo, Jira panel) returns for a scar. */
export function scarView(s: ScarRecord, hit?: Omit<ScarHit, 'scar'>) {
  const a = s.anchor;
  return {
    id: s.id,
    status: s.status,
    title: s.title,
    rule: s.rule,
    severity: s.severity,
    summary: s.summary,
    removalCondition: s.removalCondition,
    incident: s.injury,
    repo: `${a.repo.workspace}/${a.repo.slug}`,
    path: a.path,
    startLine: hit?.startLine ?? a.startLine,
    endLine: hit?.endLine ?? a.endLine,
    anchorMatch: hit?.anchorMatch ?? 'exact',
    recordedLines: { start: a.startLine, end: a.endLine },
    snippet: a.snippet,
    evidence: (s.evidence ?? []).map((e) => ({ kind: e.kind, ref: e.ref, title: e.title, url: e.url })),
    approvers: s.approvalPolicy?.approverAccountIds ?? [],
    graphSync: s.graph.syncState,
    createdAt: s.createdAt,
  };
}
export type ScarView = ReturnType<typeof scarView>;
