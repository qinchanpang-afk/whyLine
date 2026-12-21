import { describe, expect, it } from 'vitest';
import { buildTimeline, SCAR_FILE, SCAR_LINE_TEXT } from '../../seed/src/repo-history.mjs';
import { adfToText, parseImpact, section, storageToText } from '../src/incident/brief';
import { parseUnifiedDiff } from '../src/scars/diff';
import { MemoryScarRepository } from '../src/scars/repository';
import { ScarService } from '../src/scars/service';

const t = (text: string, code = false) => ({ type: 'text', text, ...(code ? { marks: [{ type: 'code' }] } : {}) });
const incidentAdf = {
  type: 'doc', version: 1, content: [
    { type: 'heading', attrs: { level: 3 }, content: [t('Impact')] },
    { type: 'bulletList', content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [t('Duration: 3 hours (2026-09-14 13:05 to 16:05 UTC)')] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [t('Cost: $40,000 (refunds processing, processor fees, goodwill credits)')] }] },
    ] },
    { type: 'heading', attrs: { level: 3 }, content: [t('Summary')] },
    { type: 'paragraph', content: [t('The capture retry fired immediately while '), t('processor.capture', true), t(' was in flight.')] },
    { type: 'heading', attrs: { level: 3 }, content: [t('Resolution')] },
    { type: 'paragraph', content: [t('Hotfix: wait 200 ms before retrying.')] },
  ],
};

describe('incident brief parsing', () => {
  it('reads impact, root cause and code hints from the seeded incident', () => {
    const { text, code } = adfToText(incidentAdf);
    expect(parseImpact(text, 'P1: Double card captures after processor timeout')).toMatchObject({
      priority: 'P1', downtimeMinutes: 180, impact: { amount: 40000, currency: 'USD' },
    });
    expect(section(text, /^summary/i)).toMatch(/retry fired immediately/);
    expect(section(text, /^resolution/i)).toBe('Hotfix: wait 200 ms before retrying.');
    expect(code).toEqual(['processor.capture']);
  });

  it('pulls code hints out of Confluence storage format', () => {
    const page = storageToText('<p><strong>Keep the 200 ms delay in <code>src/ledger/capture.ts</code>.</strong> &amp; more</p>');
    expect(page.code).toEqual(['src/ledger/capture.ts']);
    expect(page.text).toBe('Keep the 200 ms delay in src/ledger/capture.ts. & more');
  });
});

describe('check-change-risk', () => {
  const timeline = buildTimeline({ key: (id: string) => (id.startsWith('ops') ? 'OPS-1' : 'PAY-1') });
  const latest: string = timeline.at(-1)!.files[SCAR_FILE];
  const line = latest.split('\n').findIndex((l) => l.trim() === SCAR_LINE_TEXT) + 1;
  const repo = { workspace: 'why_line', slug: 'payments-gateway' };

  async function seeded() {
    const s = new ScarService(new MemoryScarRepository());
    // Same path the Archivist takes: snippet only, padded to the given line.
    await s.create({
      repo, path: SCAR_FILE, startLine: line, endLine: line, fileContent: '\n'.repeat(line - 1) + SCAR_LINE_TEXT,
      title: 'Capture retry delay', rule: 'Keep the 200 ms delay', severity: 'critical',
      injury: { incidentKey: 'OPS-1' }, owners: [{ accountId: 'acc-1', role: 'approver' }], createdBy: 'acc-1',
    });
    return s;
  }
  const diffRemoving = (at: number) =>
    `diff --git a/${SCAR_FILE} b/${SCAR_FILE}\n--- a/${SCAR_FILE}\n+++ b/${SCAR_FILE}\n@@ -${at},2 +${at},1 @@\n-    await sleep(200);\n     res = await processor.capture(req);\n`;

  it('blocks a diff that deletes the scar line', async () => {
    const hits = await (await seeded()).hitsForDiff(repo, diffRemoving(line));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ path: SCAR_FILE, lines: [line], reason: 'line-overlap' });
  });

  it('still catches it when the line numbers drifted', async () => {
    const hits = await (await seeded()).hitsForDiff(repo, diffRemoving(line + 7));
    expect(hits[0]?.reason).toBe('snippet-removed');
  });

  it('does not match tiny snippet lines such as "}" by text', async () => {
    const s = new ScarService(new MemoryScarRepository());
    await s.create({
      repo, path: 'a.ts', startLine: 10, endLine: 12, fileContent: '\n'.repeat(9) + 'if (x) {\n  await sleep(200);\n}',
      title: 't', rule: 'r', severity: 'critical',
      injury: { incidentKey: 'OPS-1' }, owners: [{ accountId: 'acc-1', role: 'approver' }], createdBy: 'acc-1',
    });
    const far = '--- a/a.ts\n+++ b/a.ts\n@@ -90,2 +90,1 @@\n-}\n-  return;\n';
    expect(await s.hitsForDiff(repo, far)).toEqual([]);
    const near = '--- a/a.ts\n+++ b/a.ts\n@@ -90,1 +90,0 @@\n-  await sleep(200);\n';
    expect((await s.hitsForDiff(repo, near))[0]?.reason).toBe('snippet-removed');
  });

  it('a repeated save with the same id leaves one scar', async () => {
    const s = new ScarService(new MemoryScarRepository());
    const input = {
      id: 'scar_00000000000000000000000000', repo, path: 'a.ts', startLine: 1, endLine: 1, fileContent: 'await sleep(200);',
      title: 't', rule: 'r', severity: 'high' as const,
      injury: { incidentKey: 'OPS-1' }, owners: [{ accountId: 'acc-1', role: 'approver' as const }], createdBy: 'acc-1',
    };
    await Promise.all([s.create(input), s.create(input)]);
    expect(await s.listForIncident('OPS-1')).toHaveLength(1);
  });

  it('ignores unrelated changes and pure insertions', async () => {
    const s = await seeded();
    expect(await s.hitsForDiff(repo, `--- a/${SCAR_FILE}\n+++ b/${SCAR_FILE}\n@@ -${line},1 +${line},2 @@\n+    // note\n     await sleep(200);\n`)).toEqual([]);
    expect(await s.hitsForDiff(repo, `--- a/README.md\n+++ b/README.md\n@@ -1,1 +1,1 @@\n-old\n+new\n`)).toEqual([]);
  });

  it('relocates the Archivist-made anchor against the real file', async () => {
    const hits = await (await seeded()).listForFile(repo, SCAR_FILE, latest);
    expect(hits[0]).toMatchObject({ anchorMatch: 'exact', startLine: line });
    const shifted = '// header\n// header\n' + latest;
    expect((await (await seeded()).listForFile(repo, SCAR_FILE, shifted))[0]).toMatchObject({ anchorMatch: 'relocated', startLine: line + 2 });
  });

  it('treats a removed "-- x" line as a removal, not a file header', () => {
    const diff = '--- a/q.ts\n+++ b/q.ts\n@@ -1,3 +1,2 @@\n-- x\n keep\n-scar\n+new\n';
    expect(parseUnifiedDiff(diff)).toEqual([{ path: 'q.ts', removed: [{ line: 1, text: '- x' }, { line: 3, text: 'scar' }] }]);
  });

  it('parses several hunks and files', () => {
    const diff = '--- a/a.ts\n+++ b/a.ts\n@@ -1,1 +1,1 @@\n-a\n+b\n@@ -9,2 +9,1 @@\n ctx\n-gone\n\\ No newline at end of file\n--- a/b.ts\n+++ b/b.ts\n@@ -2 +2 @@\n-z\n+y\n';
    expect(parseUnifiedDiff(diff)).toEqual([
      { path: 'a.ts', removed: [{ line: 1, text: 'a' }, { line: 10, text: 'gone' }] },
      { path: 'b.ts', removed: [{ line: 2, text: 'z' }] },
    ]);
  });

  it('parses deleted files under their old path', () => {
    expect(parseUnifiedDiff('--- a/x.ts\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-gone\n')).toEqual([{ path: 'x.ts', removed: [{ line: 1, text: 'gone' }] }]);
  });
});
