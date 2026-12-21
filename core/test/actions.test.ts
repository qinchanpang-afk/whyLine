import { describe, expect, it } from 'vitest';
import { saveScar } from '../src/rovo/actions';

describe('save-scar input limits', () => {
  it('rejects a huge startLine before building anything', async () => {
    const r: any = await saveScar({
      incidentKey: 'OPS-1', repo: 'w/r', path: 'a.ts', lineText: 'x', rule: 'r', startLine: 2_000_000_000,
      context: { accountId: 'u' },
    });
    expect(r.error).toMatch(/startLine/);
  });
});
