// Mirrors scar-record.schema.json (schema is the contract; keep both in sync).

export type ScarStatus = 'draft' | 'active' | 'retired';
export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type SyncState = 'pending' | 'synced' | 'rejected' | 'failed';

export interface RepoRef {
  workspace: string;
  slug: string;
  /** Known when the scar is created from Bitbucket; not when the Archivist records it from Jira. */
  uuid?: string;
}

export interface Anchor {
  repo: RepoRef;
  path: string;
  /** Commit the anchor was taken at, when known. */
  commit?: string;
  startLine: number;
  endLine: number;
  fingerprint: string;
  snippet: string;
  blameCommits?: string[];
}

export interface Injury {
  incidentKey: string;
  priority?: 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
  startedAt?: string;
  resolvedAt?: string;
  downtimeMinutes?: number;
  impact?: { amount?: number; currency?: string; description?: string };
}

export interface Evidence {
  kind: 'jira-issue' | 'confluence-page' | 'commit' | 'pull-request' | 'interview';
  ref: string;
  url?: string;
  title?: string;
  excerpt?: string;
  source?: 'graph' | 'codeFact' | 'interview' | 'agent-supplied';
}

export interface Owner {
  accountId: string;
  role: 'approver' | 'author' | 'responder';
}

export interface ScarRecord {
  schemaVersion: '1.0';
  id: string;
  status: ScarStatus;
  title: string;
  summary?: string;
  rule: string;
  severity: Severity;
  removalCondition?: string;
  anchor: Anchor;
  injury: Injury;
  evidence?: Evidence[];
  owners: Owner[];
  approvalPolicy?: { approverAccountIds?: string[]; teamAri?: string; minApprovals?: number };
  interview?: { answeredBy?: string; capturedAt?: string; answers?: Array<{ q: string; a: string }> };
  stats?: { consultations?: number; blockedChanges?: number; lastConsultedAt?: string };
  graph: {
    syncState: SyncState;
    updateSequenceNumber: number;
    connectionId?: string;
    lastSyncedAt?: string;
    lastError?: string;
  };
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

/** Flat, indexed shape stored in the KVS `scar` entity (see manifest.yml). */
export interface ScarEntity {
  fileKey: string;
  startLine: number;
  endLine: number;
  incidentKey: string;
  status: ScarStatus;
  syncState: SyncState;
  updatedAtEpoch: number;
  record: ScarRecord;
}

/** `workspace/slug:path`, lowercased repo part. Same key from MCP input and Bitbucket context. */
export function fileKeyOf(workspace: string, slug: string, path: string): string {
  return `${workspace.toLowerCase()}/${slug.toLowerCase()}:${path.replace(/^\/+/, '')}`;
}
