// Registers every graph/queries/*.cypher as a persisted Teamwork Graph query for this app
// and prints the `forge variables set` commands for the returned query keys.
// Needs core/.env: ATLASSIAN_SITE, ATLASSIAN_EMAIL, ATLASSIAN_API_TOKEN (you must be an app contributor).
// Same Cypher text re-registers to the same key (200), so this is safe to re-run.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.ATLASSIAN_SITE?.replace(/\/+$/, '');
const auth = 'Basic ' + Buffer.from(`${process.env.ATLASSIAN_EMAIL}:${process.env.ATLASSIAN_API_TOKEN}`).toString('base64');
if (!site || !process.env.ATLASSIAN_API_TOKEN) throw new Error('Set ATLASSIAN_SITE, ATLASSIAN_EMAIL, ATLASSIAN_API_TOKEN in core/.env');

const manifest = readFileSync(resolve(root, 'manifest.yml'), 'utf8');
const appId = /^\s*id:\s*(ari:cloud:ecosystem::app\/\S+)/m.exec(manifest)?.[1];
if (!appId || appId.includes('REPLACE')) throw new Error('Run `forge register` first so manifest.yml has a real app.id');

// Param names used in each query file -> schema type
const PARAMS = { ari: 'ARI' };
const ENV_NAME = (file) => 'TWG_Q_' + basename(file, '.cypher').toUpperCase().replace(/[^A-Z0-9]/g, '_');

const dir = resolve(root, 'graph', 'queries');
for (const file of readdirSync(dir).filter((f) => f.endsWith('.cypher'))) {
  const cypher = readFileSync(resolve(dir, file), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n').trim();
  const names = [...new Set([...cypher.matchAll(/\$([A-Za-z_]\w*)/g)].map((m) => m[1]))];
  const res = await fetch(`${site}/gateway/api/twg/cypher-queries`, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      appId,
      name: `whyline-${basename(file, '.cypher')}`,
      cypher,
      paramsSchema: names.map((n) => ({ name: n, type: PARAMS[n] ?? 'STRING', required: true })),
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`${file}: HTTP ${res.status}`, JSON.stringify(body.errors ?? body));
    process.exitCode = 1;
    continue;
  }
  console.log(`${file}: ${res.status === 201 ? 'registered' : 'already registered'} (version ${body.version}, status ${body.status})`);
  console.log(`  forge variables set ${ENV_NAME(file)} ${body.queryKey}`);
}
console.log('\nKeys take about a minute to propagate (QUERY_NOT_FOUND until then). Redeploy after setting variables.');
