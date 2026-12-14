import Resolver from '@forge/resolver';
import api, { assumeTrustedRoute } from '@forge/api';

const resolver = new Resolver();

// Returns the viewed file's text at the viewed commit.
resolver.define('getFile', async (req) => {
  const ctx = req.context as any;
  const repoUuid: string | undefined = ctx.extension?.repository?.uuid;
  const path: string | undefined = ctx.extension?.file?.path;
  const commit: string | undefined = ctx.extension?.commit?.hash;
  if (!repoUuid || !path || !commit) return { ok: false, error: 'No file in context' };

  // `{}` lets Bitbucket resolve the workspace from the repository UUID.
  // Path segments are encoded one by one: route`` would encode the slashes too.
  const url = `/2.0/repositories/{}/${encodeURIComponent(repoUuid)}/src/${encodeURIComponent(commit)}/` +
    path.split('/').map(encodeURIComponent).join('/');
  const res = await api.asApp().requestBitbucket(assumeTrustedRoute(url));
  if (!res.ok) return { ok: false, error: `Bitbucket returned HTTP ${res.status} for ${path}` };
  return { ok: true, path, commit, text: await res.text() };
});

export const handler = resolver.getDefinitions();
