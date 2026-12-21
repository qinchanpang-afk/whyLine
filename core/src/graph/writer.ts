import { kvs } from '@forge/kvs';
import { graph, types } from '@forge/teamwork-graph';
import type { ScarRecord } from '../scars/types';

const CONNECTION_KEY = 'graph-connection';

/** graph:connector datasource.onConnectionChange: remember the connection an admin created. */
export async function onConnectionChange(request: any) {
  const r = request?.body ?? request; // docs show both shapes
  console.log('graph connection', r?.action, r?.connectionId);
  if (r?.action === 'DELETED') await kvs.delete(CONNECTION_KEY);
  else if (r?.connectionId) await kvs.set(CONNECTION_KEY, r.connectionId);
  return { success: true, message: `Connection ${r?.action ?? 'change'} handled` };
}

export const graphConnectionId = () => kvs.get<string>(CONNECTION_KEY);

export function bitbucketUrl(s: ScarRecord) {
  const a = s.anchor;
  return `https://bitbucket.org/${a.repo.workspace}/${a.repo.slug}/src/${a.commit ?? 'HEAD'}/${a.path}#lines-${a.startLine}:${a.endLine}`;
}

/** ScarRecord as a Teamwork Graph document, associated with its incident and related issues. */
export function scarDocument(s: ScarRecord): types.DocumentObject {
  const i = s.injury;
  const issueKeys = [...new Set([i.incidentKey, ...(s.evidence ?? []).filter((e) => e.kind === 'jira-issue').map((e) => e.ref)])];
  const text = [
    `WhyLine scar: ${s.title}`,
    `Rule: ${s.rule}`,
    `Code: ${s.anchor.repo.workspace}/${s.anchor.repo.slug} ${s.anchor.path} lines ${s.anchor.startLine}-${s.anchor.endLine}`,
    `Snippet: ${s.anchor.snippet}`,
    `Incident: ${i.incidentKey}${i.priority ? ` (${i.priority})` : ''}${i.impact?.amount ? `, cost ${i.impact.amount} ${i.impact.currency ?? ''}` : ''}${i.downtimeMinutes ? `, ${i.downtimeMinutes} min` : ''}`,
    s.removalCondition ? `Safe to remove when: ${s.removalCondition}` : '',
  ].filter(Boolean).join('\n');
  return {
    schemaVersion: '1.0',
    id: s.id,
    updateSequenceNumber: s.graph.updateSequenceNumber,
    displayName: `Scar: ${s.title}`,
    description: s.rule,
    url: bitbucketUrl(s),
    createdAt: s.createdAt,
    lastUpdatedAt: s.updatedAt,
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    associations: { lastUpdatedAt: s.updatedAt, set: [{ associationType: 'issueIdOrKeys', values: issueKeys }] },
    'atlassian:document': { type: { category: 'DOCUMENT', mimeType: 'text/plain' }, content: { mimeType: 'text/plain', text } },
  };
}

/** Push one scar. Never throws: the scar is already saved in KVS; this only reports sync state. */
export async function pushScar(s: ScarRecord): Promise<ScarRecord['graph']> {
  const connectionId = await graphConnectionId();
  if (!connectionId) return { ...s.graph, syncState: 'pending', lastError: 'No Teamwork Graph connection. Connect it in admin.atlassian.com (see README).' };
  try {
    const res = await graph.setObjects({ connectionId, objects: [scarDocument(s)] });
    if (res.success && !res.results?.rejected?.length) {
      return { syncState: 'synced', updateSequenceNumber: s.graph.updateSequenceNumber, connectionId, lastSyncedAt: new Date().toISOString() };
    }
    return { ...s.graph, syncState: 'failed', connectionId, lastError: String(res.error ?? JSON.stringify(res.results?.rejected)).slice(0, 500) };
  } catch (e) {
    return { ...s.graph, syncState: 'failed', connectionId, lastError: String((e as Error).message).slice(0, 500) };
  }
}

/** Remove a retired scar from the graph. Never throws; returns an error text or undefined. */
export async function removeScar(s: ScarRecord): Promise<string | undefined> {
  const connectionId = await graphConnectionId();
  if (!connectionId) return undefined;
  try {
    const res = await graph.deleteObjectsByExternalId({ connectionId, objectType: 'atlassian:document', externalIds: [s.id] });
    return res.success ? undefined : String(res.error ?? 'delete failed').slice(0, 300);
  } catch (e) {
    return String((e as Error).message).slice(0, 300);
  }
}
