import { q } from './http.mjs';
import { doc, p } from './adf.mjs';

const PROJECT_TEMPLATES = {
  software: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
  service_desk: 'com.atlassian.servicedesk:simplified-it-service-management',
};

export function jiraSteps(jira, cfg, log) {
  const issueTypeCache = new Map();

  async function myAccountId() {
    const { data } = await jira.get('/rest/api/3/myself');
    return data.accountId;
  }

  async function ensureProject(key, name, type) {
    const found = await jira.get(`/rest/api/3/project/${key}`, { allow: [404] });
    if (found.status === 200) {
      log(`  project ${key} exists`);
      return found.data;
    }
    try {
      await jira.post('/rest/api/3/project', {
        key, name, projectTypeKey: type, projectTemplateKey: PROJECT_TEMPLATES[type],
        leadAccountId: cfg.users.u1 ?? (await myAccountId()),
      });
      log(`  created project ${key}`);
    } catch (e) {
      throw new Error(`Could not create ${type} project ${key} (${e.message}).\n` +
        `Create it by hand in Jira (${type === 'service_desk' ? 'JSM IT service management template' : 'Kanban template'}) with key ${key}, then re-run.`);
    }
    return (await jira.get(`/rest/api/3/project/${key}`)).data;
  }

  async function issueTypeId(projectKey, name) {
    const cacheKey = `${projectKey}:${name}`;
    if (issueTypeCache.has(cacheKey)) return issueTypeCache.get(cacheKey);
    const { data } = await jira.get(`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
    const types = data.issueTypes ?? data.values ?? [];
    const match = types.find((t) => t.name.toLowerCase() === name.toLowerCase())
      ?? (name !== 'Task' ? types.find((t) => t.name === 'Task') : undefined);
    if (!match) throw new Error(`No issue type "${name}" in ${projectKey}. Available: ${types.map((t) => t.name).join(', ')}`);
    issueTypeCache.set(cacheKey, match.id);
    return match.id;
  }

  async function findBySummary(projectKey, summary) {
    const jql = `project = "${projectKey}" AND summary ~ "${summary.replace(/["\\]/g, ' ').replace(/[+\-&|!(){}[\]^~*?:]/g, ' ')}"`;
    const { data } = await jira.get('/rest/api/3/search/jql' + q({ jql, fields: 'summary,status', maxResults: 50 }));
    return (data.issues ?? []).find((i) => i.fields.summary === summary) ?? null;
  }

  async function ensureIssue(projectKey, { summary, type, body, priority, assignee }, ctx) {
    const existing = await findBySummary(projectKey, summary);
    if (existing) {
      log(`  ${existing.key} exists: ${summary}`);
      return existing.key;
    }
    const fields = {
      project: { key: projectKey },
      issuetype: { id: await issueTypeId(projectKey, type) },
      summary,
      description: body ? body(ctx) : doc(p(summary)),
    };
    const accountId = assignee && cfg.users[assignee];
    if (accountId) fields.assignee = { accountId };
    if (priority) fields.priority = { name: priority };
    try {
      const { data } = await jira.post('/rest/api/3/issue', { fields });
      log(`  created ${data.key}: ${summary}`);
      return data.key;
    } catch (e) {
      if (!fields.priority && !fields.assignee) throw e;
      // Some schemes reject priority/assignee on create; retry without them.
      delete fields.priority;
      delete fields.assignee;
      const { data } = await jira.post('/rest/api/3/issue', { fields });
      log(`  created ${data.key} (without priority/assignee): ${summary}`);
      return data.key;
    }
  }

  async function updateDescription(key, body, ctx) {
    await jira.put(`/rest/api/3/issue/${key}`, { fields: { description: body(ctx) } });
  }

  async function ensureLink(fromKey, toKey) {
    const { data } = await jira.get(`/rest/api/3/issue/${fromKey}` + q({ fields: 'issuelinks' }));
    const linked = (data.fields.issuelinks ?? []).some((l) => (l.inwardIssue?.key ?? l.outwardIssue?.key) === toKey);
    if (linked) return;
    await jira.post('/rest/api/3/issueLink', {
      type: { name: cfg.jira.linkType },
      inwardIssue: { key: toKey },
      outwardIssue: { key: fromKey },
    });
    log(`  linked ${fromKey} <-> ${toKey}`);
  }

  /** Remote links upsert on globalId, so this is idempotent by construction. */
  async function ensureRemoteLink(key, globalId, url, title) {
    await jira.post(`/rest/api/3/issue/${key}/remotelink`, {
      globalId,
      application: { type: 'com.atlassian.confluence', name: 'Confluence' },
      relationship: 'Wiki Page',
      object: { url, title },
    });
  }

  async function transitionToDone(key) {
    const { data: issue } = await jira.get(`/rest/api/3/issue/${key}` + q({ fields: 'status' }));
    if (issue.fields.status.statusCategory?.key === 'done') return false;
    const { data } = await jira.get(`/rest/api/3/issue/${key}/transitions`);
    const t = (data.transitions ?? []).find((x) => x.to?.statusCategory?.key === 'done');
    if (!t) {
      log(`  ! no transition to Done for ${key}; resolve it by hand`);
      return false;
    }
    await jira.post(`/rest/api/3/issue/${key}/transitions`, { transition: { id: t.id } });
    log(`  ${key} -> ${t.to.name}`);
    return true;
  }

  async function deleteIssue(key) {
    await jira.del(`/rest/api/3/issue/${key}`, { allow: [404] });
  }

  return { ensureProject, ensureIssue, updateDescription, ensureLink, ensureRemoteLink, transitionToDone, findBySummary, deleteIssue };
}
