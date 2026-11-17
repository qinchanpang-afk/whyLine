export function bitbucketSteps(bb, cfg, log) {
  const { workspace, repoSlug, projectKey } = cfg.bitbucket;
  const repoPath = `/2.0/repositories/${encodeURIComponent(workspace)}/${encodeURIComponent(repoSlug)}`;

  async function ensureRepo() {
    const found = await bb.get(repoPath, { allow: [404] });
    if (found.status === 200) {
      log(`  repo ${workspace}/${repoSlug} exists`);
      return found.data;
    }
    const { data } = await bb.post(repoPath, {
      scm: 'git',
      is_private: true,
      description: 'Lumen Pay payments gateway (WhyLine demo data)',
      ...(projectKey ? { project: { key: projectKey } } : {}),
    });
    log(`  created repo ${workspace}/${repoSlug}`);
    return data;
  }

  /** Returns { message, date } of main's head, or null for an empty repo. */
  async function headOfMain() {
    const res = await bb.get(`${repoPath}/commits/main?pagelen=1`, { allow: [404] });
    const c = res.status === 200 ? res.data.values?.[0] : null;
    return c ? { message: c.message, date: c.date, hash: c.hash } : null;
  }

  async function deleteRepo() {
    await bb.del(repoPath, { allow: [404] });
  }

  return {
    ensureRepo,
    headOfMain,
    deleteRepo,
    gitUrl: `https://bitbucket.org/${workspace}/${repoSlug}.git`,
    webUrl: `https://bitbucket.org/${workspace}/${repoSlug}`,
  };
}
