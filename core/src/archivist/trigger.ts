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
  if (!key) return;
  const items = event?.changelog?.items;
  if (Array.isArray(items) && !items.some((i: any) => i?.field === 'status' || i?.fieldId === 'status')) return;

  const jira = new ForgeJira('app');
  const issue = await jira.getIssue(key);
  if (!issue || !isIncidentType(issue.issueType) || issue.statusCategory !== 'done') return;
  const marker = `archivist-prompted:${key}`;
  if (await kvs.get(marker)) return;
  if ((await scarService().listForIncident(key)).length) return;

  await jira.addComment(key, promptComment(key));
  await kvs.set(marker, new Date().toISOString());
  console.log(`Archivist prompt posted on ${key}`);
}
