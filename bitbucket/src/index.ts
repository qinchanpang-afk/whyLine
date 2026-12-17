import Resolver from '@forge/resolver';
import api, { assumeTrustedRoute } from '@forge/api';
import { kvs } from '@forge/kvs';
import { callBridge, checkBridgeUrl, saveBridge } from './bridge';

const resolver = new Resolver();

async function bitbucket(url: string) {
  return api.asApp().requestBitbucket(assumeTrustedRoute(url));
}

// File text at the viewed commit plus the scars core knows for it, re-located against that text.
resolver.define('getScarMap', async (req) => {
  const ctx = req.context as any;
  const repoUuid: string | undefined = ctx.extension?.repository?.uuid;
  const path: string | undefined = ctx.extension?.file?.path;
  const commit: string | undefined = ctx.extension?.commit?.hash;
  if (!repoUuid || !path || !commit) return { ok: false, error: 'No file in context' };

  // `{}` lets Bitbucket resolve the workspace from the repository UUID.
  // Path segments are encoded one by one: route`` would encode the slashes too.
  const base = `/2.0/repositories/{}/${encodeURIComponent(repoUuid)}`;
  const [fileRes, repoRes] = await Promise.all([
    bitbucket(`${base}/src/${encodeURIComponent(commit)}/` + path.split('/').map(encodeURIComponent).join('/')),
    bitbucket(base),
  ]);
  if (!fileRes.ok) return { ok: false, error: `Bitbucket returned HTTP ${fileRes.status} for ${path}` };
  const text = await fileRes.text();
  const repo: string | undefined = repoRes.ok ? (await repoRes.json()).full_name : undefined;

  const bridge = repo
    ? await callBridge<{ scars: unknown[] }>({ op: 'scarsForFile', repo, path, content: text })
    : { state: 'error' as const, error: `Bitbucket returned HTTP ${repoRes.status} for the repository` };
  return { ok: true, path, commit, repo, text, bridge };
});

// shortcut: no explicit workspace-admin check; the settings page is only reachable by workspace
// admins and the URL is restricted to Forge web trigger hosts. Add a permission check if exposed elsewhere.
resolver.define('getSettings', async () => ({
  url: (await kvs.get<string>('bridge-url')) ?? '',
  hasSecret: Boolean(await kvs.getSecret<string>('bridge-secret')),
}));

resolver.define('saveSettings', async (req) => {
  const { url, secret } = (req.payload ?? {}) as { url?: string; secret?: string };
  let clean: string;
  try { clean = checkBridgeUrl(url ?? ''); } catch (e) { return { ok: false, error: (e as Error).message }; }
  const key = secret?.trim() || (await kvs.getSecret<string>('bridge-secret'));
  if (!key) return { ok: false, error: 'Paste the bridge secret.' };
  const ping = await callBridge({ op: 'ping' }, { url: clean, secret: key });
  if (ping.state !== 'ok') return { ok: false, error: ping.state === 'error' ? ping.error : 'Not configured' };
  await saveBridge(clean, key);
  return { ok: true };
});

export const handler = resolver.getDefinitions();
