import type { ScarRecord } from './types';

export class ScarValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid ScarRecord: ${issues.join('; ')}`);
  }
}

const STATUSES = ['draft', 'active', 'retired'];
const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const SYNC_STATES = ['pending', 'synced', 'rejected', 'failed'];
const ID = /^scar_[0-9A-HJKMNP-TV-Z]{26}$/;
const INCIDENT = /^[A-Z][A-Z0-9]+-\d+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const FINGERPRINT = /^sha256:[0-9a-f]{64}$/;

const text = (v: unknown, max: number) => typeof v === 'string' && v.length >= 1 && v.length <= max;
const line = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 2_147_483_647;

/** Checks what the stored record and its indexes rely on. Throws ScarValidationError listing every problem. */
export function assertValidScar(record: unknown): asserts record is ScarRecord {
  const r = record as Partial<ScarRecord> | null;
  const bad: string[] = [];
  const check = (ok: boolean, msg: string) => { if (!ok) bad.push(msg); };

  check(r?.schemaVersion === '1.0', '/schemaVersion must be "1.0"');
  check(typeof r?.id === 'string' && ID.test(r.id), '/id must look like scar_<26 chars>');
  check(STATUSES.includes(r?.status as string), '/status is not valid');
  check(text(r?.title, 120), '/title must be 1 to 120 characters');
  check(text(r?.rule, 300), '/rule must be 1 to 300 characters');
  check(r?.summary === undefined || text(r.summary, 1000), '/summary is longer than 1000 characters');
  check(r?.removalCondition === undefined || text(r.removalCondition, 300), '/removalCondition must be 1 to 300 characters');
  check(SEVERITIES.includes(r?.severity as string), '/severity is not valid');
  const a = r?.anchor;
  check(Boolean(a) && text(a?.repo?.workspace, 200) && text(a?.repo?.slug, 200) && text(a?.path, 1000), '/anchor needs repo and path');
  check(line(a?.startLine) && line(a?.endLine), '/anchor lines must be whole numbers from 1');
  check(!line(a?.startLine) || !line(a?.endLine) || a!.endLine >= a!.startLine, '/anchor endLine must be >= startLine');
  check(typeof a?.fingerprint === 'string' && FINGERPRINT.test(a.fingerprint), '/anchor/fingerprint must be sha256:<64 hex>');
  check(text(a?.snippet, 2000), '/anchor/snippet must be 1 to 2000 characters');
  check(a?.commit === undefined || COMMIT.test(a.commit), '/anchor/commit must be a 40-character sha');
  check(typeof r?.injury?.incidentKey === 'string' && INCIDENT.test(r.injury.incidentKey), '/injury/incidentKey must look like OPS-1');
  check(Array.isArray(r?.owners) && r.owners.length > 0 && r.owners.every((o) => text(o?.accountId, 200)), '/owners needs at least one account');
  check(r?.evidence === undefined || (Array.isArray(r.evidence) && r.evidence.length <= 30), '/evidence has more than 30 entries');
  check(SYNC_STATES.includes(r?.graph?.syncState as string) && Number.isInteger(r?.graph?.updateSequenceNumber), '/graph is not valid');
  check(text(r?.createdAt, 40) && text(r?.updatedAt, 40) && text(r?.createdBy, 200), '/createdAt, /updatedAt and /createdBy are required');
  if (bad.length) throw new ScarValidationError(bad);
}
