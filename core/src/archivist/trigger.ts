// avi:jira:updated:issue. When an incident is resolved and has no scar yet, ask the team
// (once) to record what the code must remember. Runs as the app: no graph, no user.
import { kvs } from '@forge/kvs';
import { ForgeJira } from '../chain/forge-jira';
import { isIncidentType } from '../chain/jira-port';
import { scarService } from '../wiring';

export function promptComment(key: string) {
  const p = (text: string, code?: boolean) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(code ? { marks: [{ type: 'code' }] } : {}) }] });
  return {
    type: 'doc',
    version: 1,
    content: [
      p(`WhyLine Archivist: ${key} is resolved. What should the code remember so this never happens again?`),
      p('Open Rovo chat, pick the "WhyLine Archivist" agent and say:'),
      p(`Archive ${key}`, true),
      p('It reads this incident and its postmortem, proposes the line that carries the lesson, and saves a scar that shows up in Bitbucket (WhyLine ScarMap) and in coding agents via MCP.'),
    ],
  };
}

export async function incidentResolved(event: any) {
  const key: string | undefined = event?.issue?.key;
  // Every early exit logs why, so `forge logs` explains a missing comment.
  const skip = (why: string) => console.log(`Archivist skipped ${key ?? '(no key)'}: ${why}`);
  if (!key) return skip('event has no issue key');
  const items = event?.changelog?.items;
  if (Array.isArray(items) && !items.some((i: any) => i?.field === 'status' || i?.fieldId === 'status'))
    return skip(`not a status change (${items.map((i: any) => i?.fieldId ?? i?.field).join(', ')})`);

  const jira = new ForgeJira('app');
  const issue = await jira.getIssue(key);
  if (!issue) return skip('the app cannot read the issue (403/404): check the app has Browse projects on this project');
  if (!isIncidentType(issue.issueType)) return skip(`issue type "${issue.issueType}" is not an incident type`);
  if (issue.statusCategory !== 'done') return skip(`status "${issue.status}" is in category "${issue.statusCategory}", not done`);
  const marker = `archivist-prompted:${key}`;
  if (await kvs.get(marker)) return skip('already prompted once');
  if ((await scarService().listForIncident(key)).length) return skip('it already has a scar');

  // Marker first: a second event arriving while the comment is posted must not post another.
  await kvs.set(marker, new Date().toISOString());
  try {
    await jira.addComment(key, promptComment(key));
  } catch (e) {
    await kvs.delete(marker); // let the next update retry
    throw e;
  }
  console.log(`Archivist prompt posted on ${key}`);
}
