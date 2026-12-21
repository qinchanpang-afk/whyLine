import { describe, expect, it } from 'vitest';
// Real file versions from the seed history, so tests exercise the demo's actual code.
import { buildTimeline, SCAR_FILE, SCAR_LINE_TEXT } from '../../seed/src/repo-history.mjs';
import { fingerprint, relocate } from '../src/scars/fingerprint';
import { MemoryScarRepository } from '../src/scars/repository';
import { ScarService } from '../src/scars/service';
import { stableScarId } from '../src/scars/ulid';
import { resyncScars } from '../src/graph/resync';
import { ScarValidationError } from '../src/scars/validate';

const timeline = buildTimeline({ key: (id: string) => (id.startsWith('ops') ? 'OPS-1' : 'PAY-1') });
const hotfixIdx = timeline.findIndex((c: any) => /add 200ms backoff/.test(c.message));
const atHotfix: string = timeline[hotfixIdx].files[SCAR_FILE];
const latest: string = timeline.at(-1)!.files[SCAR_FILE];
const lineOf = (src: string) => src.split('\n').findIndex((l) => l.trim() === SCAR_LINE_TEXT) + 1;

const REPO = { workspace: 'LumenPay', slug: 'payments-gateway', uuid: '{11111111-2222-3333-4444-555555555555}' };
const COMMIT = 'a'.repeat(40);

function service() {
  return new ScarService(new MemoryScarRepository(), () => new Date('2026-11-18T10:00:00Z'));
}

function createInput(overrides: Record<string, unknown> = {}) {
  const line = lineOf(atHotfix);
  return {
    repo: REPO, path: SCAR_FILE, commit: COMMIT,
    startLine: line, endLine: line, fileContent: atHotfix,
    title: '200 ms retry delay prevents double-capture',
    rule: 'Do not remove or shorten this delay without payments tech lead approval',
    severity: 'critical' as const,
    injury: { incidentKey: 'OPS-1', priority: 'P1' as const, downtimeMinutes: 180, impact: { amount: 40000, currency: 'USD' } },
    owners: [{ accountId: 'acc-lead', role: 'approver' as const }],
    createdBy: 'acc-oncall',
    ...overrides,
  };
}

describe('fingerprint', () => {
  it('ignores indentation, spacing and blank lines', () => {
    expect(fingerprint(['  await sleep(200);'])).toBe(fingerprint(['await   sleep(200);', '']));
    expect(fingerprint(['await sleep(200);'])).not.toBe(fingerprint(['await sleep(100);']));
  });
});

describe('relocate', () => {
  const line = lineOf(atHotfix);
  const anchor = { startLine: line, endLine: line, fingerprint: fingerprint([SCAR_LINE_TEXT]), snippet: SCAR_LINE_TEXT };

  it('is exact on the same version', () => {
    expect(relocate(anchor, atHotfix)).toEqual({ match: 'exact', startLine: line, endLine: line });
  });

  it('follows the line after logging, metrics and the helper refactor moved it', () => {
    const r = relocate(anchor, latest);
    expect(lineOf(latest)).not.toBe(line);
    expect(r).toEqual({ match: 'relocated', startLine: lineOf(latest), endLine: lineOf(latest) });
  });

  it('reports stale when the line is deleted (the demo agent change)', () => {
    const deleted = latest.split('\n').filter((l) => l.trim() !== SCAR_LINE_TEXT).join('\n');
    expect(relocate(anchor, deleted).match).toBe('stale');
  });
});

describe('ScarService', () => {
  it('creates a valid scar with snippet and fingerprint from the file', async () => {
    const s = service();
    const scar = await s.create(createInput());
    expect(scar.id).toMatch(/^scar_[0-9A-Z]{26}$/);
    expect(scar.anchor.snippet.trim()).toBe(SCAR_LINE_TEXT);
    expect(scar.graph.syncState).toBe('pending');
    expect(scar.approvalPolicy?.approverAccountIds).toEqual(['acc-lead']);
  });

  it('finds the scar by line range on the latest version, case-insensitive repo', async () => {
    const s = service();
    await s.create(createInput());
    const l = lineOf(latest);
    const hits = await s.findForLines({ workspace: 'lumenpay', slug: 'PAYMENTS-GATEWAY' }, SCAR_FILE, l - 2, l + 1, latest);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ anchorMatch: 'relocated', startLine: l });
    expect(await s.findForLines(REPO, SCAR_FILE, 1, 5, latest)).toHaveLength(0);
  });

  it('indexes by incident', async () => {
    const s = service();
    await s.create(createInput());
    expect(await s.listForIncident('OPS-1')).toHaveLength(1);
    expect(await s.listForIncident('OPS-2')).toHaveLength(0);
  });

  it('rejects empty line ranges and invalid records', async () => {
    const s = service();
    await expect(s.create(createInput({ startLine: 999, endLine: 999 }))).rejects.toThrow(/empty/);
    await expect(s.create(createInput({ commit: 'not-a-sha' }))).rejects.toBeInstanceOf(ScarValidationError);
    await expect(s.create(createInput({ injury: { incidentKey: 'ops-1' } }))).rejects.toBeInstanceOf(ScarValidationError);
  });
});

describe('retire and resync', () => {
  it('retire keeps the record, marks it retired and is repeatable', async () => {
    const s = service();
    const made = await s.create(createInput());
    expect((await s.retire(made.id))?.status).toBe('retired');
    expect((await s.retire(made.id))?.status).toBe('retired');
    expect(await s.retire('scar_missing')).toBeUndefined();
    expect(await s.findForLines({ workspace: REPO.workspace, slug: REPO.slug }, SCAR_FILE, 1, 9999)).toHaveLength(0);
  });
  it('resync pushes pending active scars only and reports what is left', async () => {
    const s = service();
    const a = await s.create(createInput());
    const retired = await s.create(createInput({ startLine: 1, endLine: 1, fileContent: atHotfix }));
    await s.retire(retired.id);
    const failing = async () => ({ ...a.graph, syncState: 'failed' as const });
    expect(await resyncScars(s, failing)).toEqual({ synced: 0, remaining: 1 });
    const ok = async () => ({ ...a.graph, syncState: 'synced' as const });
    expect(await resyncScars(s, ok)).toEqual({ synced: 1, remaining: 0 });
    expect(await s.listUnsynced()).toEqual([retired].map((r) => expect.objectContaining({ id: r.id })));
  });
});

describe('stableScarId', () => {
  it('is repeatable and passes the id pattern', () => {
    const id = stableScarId('OPS-1|file|sha256:x');
    expect(id).toBe(stableScarId('OPS-1|file|sha256:x'));
    expect(id).not.toBe(stableScarId('OPS-2|file|sha256:x'));
    expect(id).toMatch(/^scar_[0-9A-HJKMNP-TV-Z]{26}$/);
  });
});

describe('toEntity', () => {
  it('stores updatedAtEpoch as whole Unix seconds that fit a 32-bit integer', async () => {
    const { toEntity } = await import('../src/scars/repository');
    const e = toEntity({ anchor: { startLine: 42, endLine: 42 }, injury: { incidentKey: 'OPS-1' }, status: 'active', graph: { syncState: 'pending' }, updatedAt: '2026-12-18T06:01:24.567Z' } as never, 'k');
    expect(e.updatedAtEpoch).toBe(1797573684);
    expect(Number.isInteger(e.updatedAtEpoch) && e.updatedAtEpoch < 2 ** 31).toBe(true);
  });
});
