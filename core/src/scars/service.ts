import { fingerprint, normalizeLine, overlaps, relocate, sliceLines, splitLines, type AnchorMatch } from './fingerprint';
import { parseUnifiedDiff } from './diff';
import { fileKeyOf, type Evidence, type Injury, type Owner, type RepoRef, type ScarRecord, type Severity } from './types';
import { newScarId } from './ulid';
import { assertValidScar } from './validate';
import type { ScarRepository } from './repository';

const MIN_TEXT_MATCH = 12;

export interface CreateScarInput {
  /** Fixed id, so a repeated save overwrites instead of adding a second scar. */
  id?: string;
  repo: RepoRef;
  path: string;
  commit?: string;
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
      throw new Error(`Lines ${input.startLine}-${input.endLine} of ${input.path} are empty${input.commit ? ` at ${input.commit.slice(0, 12)}` : ''}`);
    }
    const now = this.clock();
    const record: ScarRecord = {
      schemaVersion: '1.0',
      id: input.id ?? newScarId(now.getTime()),
      status: 'active',
      title: input.title,
      ...(input.summary ? { summary: input.summary } : {}),
      rule: input.rule,
      severity: input.severity,
      ...(input.removalCondition ? { removalCondition: input.removalCondition } : {}),
      anchor: {
        repo: input.repo,
        path: input.path,
        ...(input.commit ? { commit: input.commit } : {}),
        startLine: input.startLine,
        endLine: input.endLine,
        fingerprint: fingerprint(lines),
        snippet: lines.join('\n'),
      },
      injury: input.injury,
      evidence: input.evidence ?? [],
      owners: input.owners,
      approvalPolicy: { approverAccountIds: input.owners.filter((o) => o.role === 'approver').map((o) => o.accountId) },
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

  /**
   * Scars a unified diff touches: a removed or modified line inside the recorded range,
   * or a removed line whose text is part of a scar snippet (catches drifted line numbers).
   */
  async hitsForDiff(repo: { workspace: string; slug: string }, diff: string) {
    const hits: Array<{ scar: ScarRecord; path: string; lines: number[]; reason: 'line-overlap' | 'snippet-removed' }> = [];
    for (const f of parseUnifiedDiff(diff)) {
      if (f.removed.length === 0) continue;
      for (const scar of await this.repo.listByFile(fileKeyOf(repo.workspace, repo.slug, f.path))) {
        if (scar.status !== 'active') continue;
        const { startLine, endLine } = scar.anchor;
        // Short lines ("}", "return;") appear all over a file: matching them by text would block unrelated edits.
        const snippet = new Set(splitLines(scar.anchor.snippet).map(normalizeLine).filter((l) => l.length >= MIN_TEXT_MATCH));
        const inRange = f.removed.filter((r) => r.line >= startLine && r.line <= endLine);
        const byText = f.removed.filter((r) => snippet.has(normalizeLine(r.text)));
        if (inRange.length || byText.length) {
          hits.push({ scar, path: f.path, lines: [...new Set([...inRange, ...byText].map((r) => r.line))], reason: inRange.length ? 'line-overlap' : 'snippet-removed' });
        }
      }
    }
    return hits;
  }

  listUnsynced() {
    return this.repo.listUnsynced();
  }

  /** Stops a scar from blocking or showing anywhere. The record stays, so the same scar can be saved again. */
  async retire(id: string): Promise<ScarRecord | undefined> {
    const scar = await this.repo.get(id);
    if (!scar || scar.status === 'retired') return scar;
    return this.update({ ...scar, status: 'retired' });
  }

  /** Store a changed record (e.g. graph sync state) under its existing file key. */
  async update(record: ScarRecord): Promise<ScarRecord> {
    const next = { ...record, updatedAt: this.clock().toISOString() };
    assertValidScar(next);
    await this.repo.put(next, this.fileKey(next));
    return next;
  }

  private fileKey(r: ScarRecord) {
    return fileKeyOf(r.anchor.repo.workspace, r.anchor.repo.slug, r.anchor.path);
  }
}
