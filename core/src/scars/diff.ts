/** Lines a unified diff removes or modifies, per file, numbered on the old side. */
export interface FileChange {
  path: string;
  removed: Array<{ line: number; text: string }>;
}

// Pure insertions are ignored: they never change an existing scar line.
export function parseUnifiedDiff(diff: string): FileChange[] {
  const files: FileChange[] = [];
  let cur: FileChange | undefined;
  let minusPath = '';
  let oldLine = 0;
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('--- ')) { minusPath = line.slice(4).trim().replace(/^a\//, ''); continue; }
    if (line.startsWith('+++ ')) {
      const plus = line.slice(4).trim().replace(/^b\//, '');
      cur = { path: plus === '/dev/null' ? minusPath : plus, removed: [] };
      files.push(cur);
      continue;
    }
    const h = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/.exec(line);
    if (h) { oldLine = Number(h[1]); continue; }
    if (!cur) continue;
    if (line.startsWith('-')) cur.removed.push({ line: oldLine++, text: line.slice(1) });
    else if (line.startsWith(' ')) oldLine++;
  }
  return files.filter((f) => f.path && f.path !== '/dev/null');
}
