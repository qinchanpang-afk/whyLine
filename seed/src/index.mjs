#!/usr/bin/env node
// WhyLine demo seeder. Idempotent: every step looks for its object before creating it.
//   npm run seed                 create or complete the demo data
//   npm run seed -- --close-incidents   also resolve the incidents (fires the Archivist trigger)
//   npm run seed:dry             build the git history locally only, no network
//   npm run seed:reset -- --yes  delete seeded issues, pages and repo (projects/space are kept)
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { loadConfig } from './config.mjs';
import { createClient } from './http.mjs';
import { jiraSteps } from './jira.mjs';
import { confluenceSteps } from './confluence.mjs';
import { bitbucketSteps } from './bitbucket.mjs';
import { buildRepo, pushRepo } from './git.mjs';
import { buildTimeline, SCAR_FILE, SCAR_LINE_TEXT } from './repo-history.mjs';
import { PAY_ISSUES, INCIDENTS, PAGES } from './story.mjs';

const args = new Set(process.argv.slice(2));
const log = (...m) => console.log(...m);
const here = dirname(fileURLToPath(import.meta.url));
const workDir = resolve(here, '..', '.seed-work', 'repo');

function scarLocation(repoDir) {
  const lines = readFileSync(resolve(repoDir, SCAR_FILE), 'utf8').split('\n');
  const idx = lines.findIndex((l) => l.trim() === SCAR_LINE_TEXT);
  return idx + 1;
}

async function dryRun() {
  log('Dry run: building git history locally with placeholder keys.');
  const keys = new Map();
  PAY_ISSUES.forEach((i, n) => keys.set(i.id, `PAY-${n + 1}`));
  INCIDENTS.forEach((i, n) => keys.set(i.id, `OPS-${n + 1}`));
  const timeline = buildTimeline({ key: (id) => keys.get(id) ?? `?${id}` });
  const { head, count } = buildRepo(workDir, timeline);
  log(`  ${count} commits, head ${head.slice(0, 12)}`);
  log(`  scar line: ${SCAR_FILE}:${scarLocation(workDir)} (${SCAR_LINE_TEXT})`);
  log(`  repo at ${workDir}`);
}

async function main() {
  if (args.has('--dry-run')) return dryRun();

  const cfg = loadConfig();
  const site = createClient({ service: 'atlassian', baseUrl: cfg.site, email: cfg.email, token: cfg.token });
  const bbApi = createClient({ service: 'bitbucket', baseUrl: 'https://api.bitbucket.org', email: cfg.bitbucket.email, token: cfg.bitbucket.token });
  const jira = jiraSteps(site, cfg, log);
  const wiki = confluenceSteps(site, cfg, log);
  const bb = bitbucketSteps(bbApi, cfg, log);
  const PAY = cfg.jira.softwareKey;
  const OPS = cfg.jira.incidentKey;

  if (args.has('--reset')) {
    if (!args.has('--yes')) throw new Error('--reset deletes seeded issues, pages and the repo. Re-run with --reset --yes.');
    log('Reset: deleting seeded objects');
    for (const i of [...PAY_ISSUES.map((x) => [PAY, x]), ...INCIDENTS.map((x) => [OPS, x])]) {
      const found = await jira.findBySummary(i[0], i[1].summary);
      if (found) { await jira.deleteIssue(found.key); log(`  deleted ${found.key}`); }
    }
    const spaceId = await wiki.ensureSpace();
    for (const pg of PAGES) await wiki.deletePage(spaceId, pg.title);
    await bb.deleteRepo();
    log('  deleted repo. Done.');
    return;
  }

  // 1. Projects ------------------------------------------------------------------
  log('Jira projects');
  await jira.ensureProject(PAY, 'Payments', 'software');
  await jira.ensureProject(OPS, 'Operations', 'service_desk');

  // 2. Issues and incidents (placeholder descriptions first; keys are needed everywhere)
  log('Issues');
  const keys = new Map();
  for (const i of PAY_ISSUES) keys.set(i.id, await jira.ensureIssue(PAY, { ...i, body: undefined }));
  log('Incidents');
  for (const i of INCIDENTS) {
    keys.set(i.id, await jira.ensureIssue(OPS, {
      summary: i.summary, type: cfg.jira.incidentType, priority: cfg.jira.priorities[i.priority], assignee: i.assignee,
    }));
  }

  const pages = new Map();
  const ctx = {
    key: (id) => keys.get(id) ?? (() => { throw new Error(`unknown issue id ${id}`); })(),
    browse: (id) => `${cfg.site}/browse/${ctx.key(id)}`,
    pageUrl: (id) => pages.get(id)?.url ?? '#',
    pageTitle: (id) => PAGES.find((p) => p.id === id)?.title ?? id,
  };

  // 3. Confluence ------------------------------------------------------------------
  log('Confluence');
  const spaceId = await wiki.ensureSpace();
  for (const pg of PAGES) pages.set(pg.id, await wiki.ensurePage(spaceId, pg.title, pg.body(ctx)));

  // 4. Descriptions, links, remote links ------------------------------------------
  log('Descriptions and links');
  for (const i of PAY_ISSUES.filter((x) => x.body)) await jira.updateDescription(ctx.key(i.id), i.body, ctx);
  for (const i of INCIDENTS) {
    await jira.updateDescription(ctx.key(i.id), i.body, ctx);
    for (const l of i.links) await jira.ensureLink(ctx.key(i.id), ctx.key(l));
  }
  for (const pg of PAGES) {
    for (const from of pg.remoteLinkFrom) {
      await jira.ensureRemoteLink(ctx.key(from), `whyline-seed:${pg.id}`, pages.get(pg.id).url, pg.title);
    }
  }

  // 5. Workflow state ------------------------------------------------------------
  log('Transitions');
  for (const i of PAY_ISSUES.filter((x) => x.done)) await jira.transitionToDone(ctx.key(i.id));
  if (args.has('--close-incidents')) {
    for (const i of INCIDENTS) await jira.transitionToDone(ctx.key(i.id));
  } else {
    log('  incidents left open (close them after installing WhyLine to trigger the Archivist)');
  }

  // 6. Bitbucket repo with 6 months of history -------------------------------------
  log('Bitbucket');
  await bb.ensureRepo();
  const timeline = buildTimeline(ctx);
  const last = timeline.at(-1);
  const head = await bb.headOfMain();
  const upToDate = head && head.message.trim() === last.message.trim() && Date.parse(head.date) === Date.parse(last.date);
  if (upToDate) {
    log(`  main is current (${head.hash.slice(0, 12)})`);
  } else if (head && !args.has('--force-push')) {
    log('  ! main has different history. Re-run with --force-push to replace it.');
  } else {
    const built = buildRepo(workDir, timeline);
    log(`  built ${built.count} commits locally, pushing...`);
    pushRepo(workDir, { url: bb.gitUrl, username: cfg.bitbucket.gitUsername, token: cfg.bitbucket.token, force: Boolean(head) });
  }

  log('\nDone.');
  log(`  Scar line: ${bb.webUrl}/src/main/${SCAR_FILE}  (${SCAR_LINE_TEXT})`);
  log(`  Incidents: ${INCIDENTS.map((i) => ctx.key(i.id)).join(', ')}`);
  log('  Manual once: connect Bitbucket to Jira (Jira > Apps > Bitbucket integration) so commit keys show in the dev panel.');
}

main().catch((e) => {
  console.error('\nSeed failed:', e.message);
  process.exitCode = 1;
});
