import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import schema from './scar-record.schema.json';
import type { ScarRecord } from './types';

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateFn = ajv.compile<ScarRecord>(schema);

export class ScarValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid ScarRecord: ${issues.join('; ')}`);
  }
}

export function assertValidScar(record: unknown): asserts record is ScarRecord {
  if (!validateFn(record)) {
    const issues = (validateFn.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}`);
    throw new ScarValidationError(issues);
  }
  const r = record as ScarRecord;
  if (r.anchor.endLine < r.anchor.startLine) {
    throw new ScarValidationError(['/anchor endLine must be >= startLine']);
  }
}
