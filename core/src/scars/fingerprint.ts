import { createHash } from 'node:crypto';

/** Trim and collapse whitespace so re-indentation and reformatting don't break anchors. */
export function normalizeLine(line: string): string {
  return line.trim().replace(/\s+/g, ' ');
}

export function splitLines(text: string): string[] {
  return text.split(/\r?\n/);
}

function meaningful(lines: string[]): string[] {
  return lines.map(normalizeLine).filter((l) => l.length > 0);
}

/** sha256 over the anchored lines, blank lines ignored. */
export function fingerprint(textOrLines: string | string[]): string {
  const lines = typeof textOrLines === 'string' ? splitLines(textOrLines) : textOrLines;
  return 'sha256:' + createHash('sha256').update(meaningful(lines).join('\n')).digest('hex');
}

/** 1-based inclusive slice. */
export function sliceLines(content: string, startLine: number, endLine: number): string[] {
  return splitLines(content).slice(startLine - 1, endLine);
}

export type AnchorMatch = 'exact' | 'relocated' | 'stale';

export interface Relocation {
  match: AnchorMatch;
  startLine: number;
  endLine: number;
}

/**
 * Finds where an anchor's lines are in the current file.
 * - exact: same lines still at the same place
 * - relocated: same lines (by fingerprint) moved; nearest occurrence wins
 * - stale: lines no longer present; original numbers returned
 */
export function relocate(
  anchor: { startLine: number; endLine: number; fingerprint: string; snippet: string },
  content: string,
): Relocation {
  const lines = splitLines(content);
  if (fingerprint(lines.slice(anchor.startLine - 1, anchor.endLine)) === anchor.fingerprint) {
    return { match: 'exact', startLine: anchor.startLine, endLine: anchor.endLine };
  }

  const k = meaningful(splitLines(anchor.snippet)).length;
  if (k === 0) return { match: 'stale', startLine: anchor.startLine, endLine: anchor.endLine };

  // Indices of non-blank lines; slide a window of k of them.
  const idx: number[] = [];
  lines.forEach((l, i) => { if (normalizeLine(l)) idx.push(i); });

  const first = meaningful(splitLines(anchor.snippet))[0];
  let best: Relocation | null = null;
  for (let i = 0; i + k <= idx.length; i++) {
    const start = idx[i];
    const end = idx[i + k - 1];
    if (normalizeLine(lines[start]) !== first) continue; // hashing every window is wasted work
    if (fingerprint(lines.slice(start, end + 1)) !== anchor.fingerprint) continue;
    const candidate = { match: 'relocated' as const, startLine: start + 1, endLine: end + 1 };
    if (!best || Math.abs(candidate.startLine - anchor.startLine) < Math.abs(best.startLine - anchor.startLine)) {
      best = candidate;
    }
  }
  return best ?? { match: 'stale', startLine: anchor.startLine, endLine: anchor.endLine };
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}
