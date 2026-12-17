// Client for whyline-core's read-only web trigger bridge. Bitbucket workspace apps cannot
// read Jira or core's storage, so scars come over HTTPS with a per-installation secret.
import { fetch } from '@forge/api';
import { kvs } from '@forge/kvs';

// Forge web trigger hosts (v1 and v2 URL formats). Must match permissions.external.fetch.backend.
const ALLOWED_HOSTS = [/\.hello\.atlassian-dev\.net$/, /\.webtrigger\.atlassian\.app$/];

export function checkBridgeUrl(raw: string): string {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new Error('Not a URL'); }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.some((h) => h.test(url.hostname))) {
    throw new Error('Paste the bridge URL from Jira settings → Apps → WhyLine (a Forge web trigger URL).');
  }
  return url.toString();
}

export type BridgeResult<T> = { state: 'ok'; data: T } | { state: 'not-configured' } | { state: 'error'; error: string };

export async function callBridge<T>(body: unknown, cfg?: { url: string; secret: string }): Promise<BridgeResult<T>> {
  const url = cfg?.url ?? (await kvs.get<string>('bridge-url'));
  const secret = cfg?.secret ?? (await kvs.getSecret<string>('bridge-secret'));
  if (!url || !secret) return { state: 'not-configured' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { state: 'error', error: data?.error ?? `WhyLine core returned HTTP ${res.status}` };
    return { state: 'ok', data: data as T };
  } catch (e) {
    return { state: 'error', error: `Cannot reach WhyLine core: ${(e as Error).message}` };
  }
}

export async function saveBridge(url: string, secret: string) {
  await kvs.set('bridge-url', url);
  await kvs.setSecret('bridge-secret', secret);
}
