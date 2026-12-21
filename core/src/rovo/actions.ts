// Rovo actions. The Archivist agent and the rovo:mcp server both call these.
// Inputs come from an LLM or an MCP client: validate everything.
import { ForgeJira } from '../chain/forge-jira';
import { briefEvidence, buildBrief } from '../incident/brief';
import { ForgeConfluence } from '../incident/forge-confluence';
import { pushScar, removeScar } from '../graph/writer';
import { fingerprint, splitLines } from '../scars/fingerprint';
import { stableScarId } from '../scars/ulid';
import { fileKeyOf, type Severity } from '../scars/types';
import { scarView } from '../scars/view';
import { scarService } from '../wiring';

type Payload = Record<string, unknown> & { context?: { accountId?: string } };

class InputError extends Error {}

const KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;
const MAX_START_LINE = 1_000_000;
const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low'];

function str(p: Payload, name: string, max = 2000): string {
  const v = p[name];
  if (typeof v !== 'string' || !v.trim()) throw new InputError(`"${name}" is required`);
  if (v.length > max) throw new InputError(`"${name}" is longer than ${max} characters`);
  return v;
}
const optStr = (p: Payload, name: string, max = 2000) => (p[name] === undefined || p[name] === '' ? undefined : str(p, name, max));
function optInt(p: Payload, name: string): number | undefined {
  if (p[name] === undefined || p[name] === '') return undefined;
  const n = Number(p[name]);
  if (!Number.isInteger(n) || n < 1) throw new InputError(`"${name}" must be a positive whole number`);
  return n;
}
function issueKey(p: Payload, name = 'incidentKey') {
  const k = str(p, name, 50).trim().toUpperCase();
  if (!KEY_RE.test(k)) throw new InputError(`"${name}" must look like OPS-1`);
  return k;
}
function repoOf(p: Payload) {
  const m = /^([\w.-]+)\/([\w.-]+)$/.exec(str(p, 'repo', 200).trim());
  if (!m) throw new InputError('"repo" must be "workspace/repo-slug", e.g. why_line/payments-gateway');
  return { workspace: m[1], slug: m[2] };
}
function pathOf(p: Payload) {
  const path = str(p, 'path', 500).trim().replace(/^\/+/, '');
  if (path.split('/').includes('..')) throw new InputError('"path" must be a repository path');
  return path;
}

/** Runs an action; input problems come back as { error } so the agent can explain them. */
const action = (fn: (p: Payload) => Promise<unknown>) => async (payload: Payload) => {
  try {
    return await fn(payload ?? {});
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    console.error('action failed', e);
    return { error: `WhyLine failed: ${(e as Error).message}` };
  }
};

const brief = (key: string) => buildBrief(new ForgeJira(), new ForgeConfluence(), key);

export const getIncidentBrief = action(async (p) => {
  const key = issueKey(p);
  const b = await brief(key);
  if (!b) return { error: `${key} does not exist or you cannot see it.` };
  const existing = await scarService().listForIncident(key);
  return { ...b, existingScars: existing.filter((s) => s.status === 'active').map((s) => scarView(s)) };
});

export const saveScar = action(async (p) => {
  const accountId = p.context?.accountId;
  if (!accountId) return { error: 'No user context: scars can only be saved by a signed-in user.' };
  const key = issueKey(p);
  const repo = repoOf(p);
  const path = pathOf(p);
  const lines = splitLines(str(p, 'lineText', 2000));
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0 || lines.length > 30) throw new InputError('"lineText" must be 1 to 30 lines of code copied from the file');
  const startLine = optInt(p, 'startLine') ?? 1;
  // The snippet is padded with startLine - 1 blank lines below: an unbounded value exhausts memory.
  if (startLine > MAX_START_LINE) throw new InputError(`"startLine" must be at most ${MAX_START_LINE}`);
  const rule = str(p, 'rule', 300);

  const b = await brief(key);
  if (!b) return { error: `${key} does not exist or you cannot see it.` };
  if (!b.isIncident) return { error: `${key} is not an incident. Scars record what an incident taught; link the work item to its incident instead.` };

  // Scars steer people and agents: only the people on the incident, or a Jira admin, may add one.
  if (!b.participants.includes(accountId) && !(await new ForgeJira().isAdmin())) {
    return { error: `Only the assignee or reporter of ${key}, or a Jira administrator, can record a scar for it.` };
  }

  const scars = scarService();
  const fp = fingerprint(lines);
  const dup = (await scars.listForIncident(key)).find((s) =>
    s.status === 'active' && s.anchor.fingerprint === fp && fileKeyOf(s.anchor.repo.workspace, s.anchor.repo.slug, s.anchor.path) === fileKeyOf(repo.workspace, repo.slug, path));
  if (dup) return { status: 'already-recorded', scar: scarView(dup) };

  const severityIn = optStr(p, 'severity', 20)?.toLowerCase() as Severity | undefined;
  const severity: Severity = severityIn && SEVERITIES.includes(severityIn) ? severityIn
    : b.injury.priority === 'P1' ? 'critical' : b.injury.priority === 'P2' ? 'high' : 'medium';

  const created = await scars.create({
    id: stableScarId(`${key}|${fileKeyOf(repo.workspace, repo.slug, path)}|${fp}`),
    repo, path, startLine, endLine: startLine + lines.length - 1,
    // The Archivist has no file content: pad so the snippet lands on startLine.
    // ScarMap and why-is-this-here re-locate it against the real file by fingerprint.
    fileContent: '\n'.repeat(startLine - 1) + lines.join('\n'),
    title: (optStr(p, 'title', 120) ?? b.summary.replace(/^P\d:\s*/, '')).slice(0, 120),
    rule,
    severity,
    summary: [b.rootCause, b.resolution].filter(Boolean).join('\n\n').slice(0, 1000) || undefined,
    removalCondition: optStr(p, 'removalCondition', 300),
    injury: b.injury,
    owners: [{ accountId, role: 'approver' }],
    evidence: briefEvidence(b),
    createdBy: accountId,
  });
  const saved = await scars.update({ ...created, graph: await pushScar(created) });
  return {
    status: 'created',
    scar: scarView(saved),
    next: `Open ${path} in Bitbucket (${repo.workspace}/${repo.slug}) and choose "WhyLine ScarMap" in the file viewer.`,
  };
});

export const whyIsThisHere = action(async (p) => {
  const repo = repoOf(p);
  const path = pathOf(p);
  const start = optInt(p, 'startLine') ?? 1;
  const end = Math.max(optInt(p, 'endLine') ?? start, start);
  const content = optStr(p, 'fileContent', 2_000_000);
  const hits = await scarService().findForLines(repo, path, start, end, content);
  const scars = hits.map((h) => scarView(h.scar, h));
  return {
    verdict: scars.length
      ? `STOP: ${scars.length} scar(s) on ${path}:${start}-${end}. Quote the rule and the incident to the user and get approval before changing these lines.`
      : `No recorded scars on ${path}:${start}-${end}.`,
    scars,
  };
});

export const checkChangeRisk = action(async (p) => {
  const repo = repoOf(p);
  const diff = str(p, 'diff', 2_000_000);
  const hits = await scarService().hitsForDiff(repo, diff);
  const risk = hits.some((h) => h.scar.severity === 'critical' || h.scar.severity === 'high') ? 'block' : hits.length ? 'ask' : 'ok';
  return {
    risk,
    hits: hits.map((h) => ({ path: h.path, lines: h.lines, reason: h.reason, scar: scarView(h.scar) })),
    requiredApprovers: [...new Set(hits.flatMap((h) => h.scar.approvalPolicy?.approverAccountIds ?? []))],
    instruction: risk === 'ok' ? 'No scars touched.' : 'Do not apply this change yet. Quote each scar rule and incident to the user and ask a listed approver.',
  };
});

export const retireScar = action(async (p) => {
  if (!(await new ForgeJira().isAdmin())) return { error: 'Only Jira administrators can retire a scar.' };
  const id = str(p, 'scarId', 64).trim();
  const scar = await scarService().retire(id);
  if (!scar) return { error: `No scar with id ${id}.` };
  const graphError = await removeScar(scar);
  return { status: 'retired', scar: scarView(scar), ...(graphError ? { graphError } : {}) };
});
