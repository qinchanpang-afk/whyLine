// Downloads the Teamwork Graph GraphQL schema so typed fragments (JiraWorkItem, ConfluencePage...)
// can be checked before adding them to src/graph/queries.ts. Output: graph/twg-schema.graphql
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.ATLASSIAN_SITE?.replace(/\/+$/, '');
const auth = 'Basic ' + Buffer.from(`${process.env.ATLASSIAN_EMAIL}:${process.env.ATLASSIAN_API_TOKEN}`).toString('base64');
if (!site) throw new Error('Set ATLASSIAN_SITE, ATLASSIAN_EMAIL, ATLASSIAN_API_TOKEN in core/.env');

const res = await fetch(`${site}/gateway/api/graphql/twg/schema`, { headers: { Authorization: auth } });
const text = await res.text();
if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
mkdirSync(resolve(root, 'graph'), { recursive: true });
writeFileSync(resolve(root, 'graph', 'twg-schema.graphql'), text);
console.log(`Saved ${text.length} bytes to graph/twg-schema.graphql`);
for (const t of ['CypherQueryResultNode', 'CypherQueryResultListNode', 'JiraWorkItem', 'ConfluencePage', 'AtlassianUser', 'AtlassianTeam']) {
  console.log(`  ${t}: ${text.includes(`type ${t}`) ? 'present' : 'NOT FOUND'}`);
}
