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
  // Lines left in the current hunk. Inside a hunk "--- x" is a removed line, not a header.
  let oldLeft = 0;
  let newLeft = 0;
  for (const line of diff.split(/\r?\n/)) {
    if (oldLeft > 0 || newLeft > 0) {
      if (line.startsWith('\\')) continue; // "\ No newline at end of file"
      if (line.startsWith('-')) { cur?.removed.push({ line: oldLine++, text: line.slice(1) }); oldLeft--; }
      else if (line.startsWith('+')) newLeft--;
      else { oldLine++; oldLeft--; newLeft--; } // context (editors may strip the leading space of blank lines)
      continue;
    }
    if (line.startsWith('--- ')) { minusPath = line.slice(4).trim().replace(/^a\//, ''); continue; }
    if (line.startsWith('+++ ')) {
      const plus = line.slice(4).trim().replace(/^b\//, '');
      cur = { path: plus === '/dev/null' ? minusPath : plus, removed: [] };
      files.push(cur);
      continue;
    }
    const h = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
    if (h) { oldLine = Number(h[1]); oldLeft = Number(h[2] ?? 1); newLeft = Number(h[3] ?? 1); }
  }
  return files.filter((f) => f.path && f.path !== '/dev/null');
}
