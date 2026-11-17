import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Builds the repo in `dir` from a timeline. The user's global/system git config is
 * isolated (empty GIT_CONFIG_GLOBAL) so hooks, autocrlf or signing settings can't
 * change these synthetic fixture commits by fictional authors.
 */
export function buildRepo(dir, timeline) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const emptyConfig = join(dir, '..', '.seed-gitconfig');
  writeFileSync(emptyConfig, '');
  const baseEnv = { ...process.env, GIT_CONFIG_GLOBAL: emptyConfig, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (args, env = {}) => execFileSync('git', args, { cwd: dir, env: { ...baseEnv, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();

  git(['init', '-q', '-b', 'main']);
  git(['config', 'core.autocrlf', 'false']);

  for (const c of timeline) {
    for (const [path, content] of Object.entries(c.files)) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
    git(['add', '-A']);
    git(['commit', '-q', '--allow-empty', '-m', c.message], {
      GIT_AUTHOR_NAME: c.author.name,
      GIT_AUTHOR_EMAIL: c.author.email,
      GIT_AUTHOR_DATE: c.date,
      GIT_COMMITTER_NAME: c.author.name,
      GIT_COMMITTER_EMAIL: c.author.email,
      GIT_COMMITTER_DATE: c.date,
    });
  }
  return { head: git(['rev-parse', 'HEAD']), count: Number(git(['rev-list', '--count', 'HEAD'])), git };
}

/** Pushes main using an Authorization header passed through env (never argv or remote URL). */
export function pushRepo(dir, { url, username, token, force }) {
  if (!existsSync(join(dir, '.git'))) throw new Error('repo not built');
  const header = 'Authorization: Basic ' + Buffer.from(`${username}:${token}`).toString('base64');
  execFileSync('git', ['push', ...(force ? ['--force'] : []), url, 'main:main'], {
    cwd: dir,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: join(dir, '..', '.seed-gitconfig'),
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.extraHeader',
      GIT_CONFIG_VALUE_0: header,
    },
  });
}
