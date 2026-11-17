import { fingerprint, overlaps, relocate, sliceLines, type AnchorMatch } from './fingerprint';
import { fileKeyOf, type Evidence, type Injury, type Owner, type RepoRef, type ScarRecord, type Severity } from './types';
import { newScarId } from './ulid';
import { assertValidScar } from './validate';
import type { ScarRepository } from './repository';

export interface CreateScarInput {
  repo: RepoRef;
  path: string;
  commit: string;
  startLine: number;
  endLine: number;
  /** Full file content at `commit`; the snippet + fingerprint are taken from it. */
  fileContent: string;
  title: string;
  rule: string;
  severity: Severity;
  summary?: string;
  removalCondition?: string;
  injury: Injury;
  owners: Owner[];
  evidence?: Evidence[];
  interview?: ScarRecord['interview'];
  createdBy: string;
}

export interface ScarHit {
  scar: ScarRecord;
  anchorMatch: AnchorMatch;
  /** Where the scar is in the content the caller supplied (or the stored lines if none). */
  startLine: number;
  endLine: number;
}

export class ScarService {
  constructor(private readonly repo: ScarRepository, private readonly clock: () => Date = () => new Date()) {}

  async create(input: CreateScarInput): Promise<ScarRecord> {
    const lines = sliceLines(input.fileContent, input.startLine, input.endLine);
    if (lines.length === 0 || lines.every((l) => !l.trim())) {
      throw new Error(`Lines ${input.startLine}-${input.endLine} of ${input.path} are empty at ${input.commit.slice(0, 12)}`);
    }
    const now = this.clock();
    const record: ScarRecord = {
      schemaVersion: '1.0',
      id: newScarId(now.getTime()),
      status: 'active',
      title: input.title,
      ...(input.summary ? { summary: input.summary } : {}),
      rule: input.rule,
      severity: input.severity,
      ...(input.removalCondition ? { removalCondition: input.removalCondition } : {}),
      anchor: {
        repo: input.repo,
        path: input.path,
        commit: input.commit,
        startLine: input.startLine,
        endLine: input.endLine,
        fingerprint: fingerprint(lines),
        snippet: lines.join('\n'),
      },
      injury: input.injury,
      evidence: input.evidence ?? [],
      owners: input.owners,
      approvalPolicy: { approverAccountIds: input.owners.filter((o) => o.role === 'approver').map((o) => o.accountId), minApprovals: 1 },
      ...(input.interview ? { interview: input.interview } : {}),
      stats: { consultations: 0, blockedChanges: 0 },
      graph: { syncState: 'pending', updateSequenceNumber: now.getTime() },
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      createdBy: input.createdBy,
    };
    assertValidScar(record);
    await this.repo.put(record, this.fileKey(record));
    return record;
  }

  /**
   * Scars on a line range. With `currentContent`, anchors are re-located first, so
   * line numbers refer to the caller's version of the file.
   */
  async findForLines(
    repo: { workspace: string; slug: string },
    path: string,
    startLine: number,
    endLine: number,
    currentContent?: string,
  ): Promise<ScarHit[]> {
    const scars = await this.repo.listByFile(fileKeyOf(repo.workspace, repo.slug, path));
    return scars
      .filter((s) => s.status === 'active')
      .map((scar) => {
        const loc = currentContent
          ? relocate(scar.anchor, currentContent)
          : { match: 'exact' as AnchorMatch, startLine: scar.anchor.startLine, endLine: scar.anchor.endLine };
        return { scar, anchorMatch: loc.match, startLine: loc.startLine, endLine: loc.endLine };
      })
      .filter((h) => overlaps(h.startLine, h.endLine, startLine, endLine));
  }

  /** All active scars in a file, re-located against `currentContent` when given. */
  async listForFile(repo: { workspace: string; slug: string }, path: string, currentContent?: string): Promise<ScarHit[]> {
    return this.findForLines(repo, path, 1, Number.MAX_SAFE_INTEGER, currentContent);
  }

  listForIncident(incidentKey: string) {
    return this.repo.listByIncident(incidentKey);
  }

  private fileKey(r: ScarRecord) {
    return fileKeyOf(r.anchor.repo.workspace, r.anchor.repo.slug, r.anchor.path);
  }
}
