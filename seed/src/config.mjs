function env(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

function required(name) {
  const v = env(name);
  if (v === undefined) throw new Error(`Missing ${name}. Copy seed/.env.example to seed/.env and fill it in.`);
  return v;
}

/** Config for a real run. Throws on missing credentials. */
export function loadConfig() {
  const email = required('ATLASSIAN_EMAIL');
  const token = required('ATLASSIAN_API_TOKEN');
  return {
    site: required('ATLASSIAN_SITE').replace(/\/+$/, ''),
    email,
    token,
    bitbucket: {
      workspace: required('BITBUCKET_WORKSPACE'),
      repoSlug: env('BITBUCKET_REPO_SLUG', 'payments-gateway'),
      projectKey: env('BITBUCKET_PROJECT_KEY', null),
      email: env('BITBUCKET_EMAIL', email),
      token: env('BITBUCKET_API_TOKEN', token),
      gitUsername: env('BITBUCKET_GIT_USERNAME', 'x-bitbucket-api-token-auth'),
    },
    jira: {
      softwareKey: env('JIRA_SOFTWARE_PROJECT_KEY', 'PAY'),
      incidentKey: env('JIRA_INCIDENT_PROJECT_KEY', 'OPS'),
      incidentType: env('JIRA_INCIDENT_ISSUE_TYPE', '[System] Incident'),
      priorities: { P1: env('JIRA_PRIORITY_P1', null), P2: env('JIRA_PRIORITY_P2', null) },
      linkType: env('JIRA_LINK_TYPE', 'Relates'),
    },
    confluence: {
      spaceKey: env('CONFLUENCE_SPACE_KEY', 'ENG'),
      spaceName: env('CONFLUENCE_SPACE_NAME', 'Lumen Pay Engineering'),
    },
    users: {
      u1: env('SEED_USER_1', null),
      u2: env('SEED_USER_2', null),
      u3: env('SEED_USER_3', null),
    },
  };
}
