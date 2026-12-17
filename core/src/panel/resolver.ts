// jira:issueContext "WhyLine": the context chain and scars for the open issue.
import Resolver from '@forge/resolver';
import { contextChain } from '../wiring';
import { scarView } from '../scars/view';

const resolver = new Resolver();

resolver.define('getChain', async (req) => {
  const ctx = req.context as any;
  const issueKey: string | undefined = ctx.extension?.issue?.key;
  if (!issueKey) return { ok: false, error: 'No issue in context' };
  const started = Date.now();
  try {
    const chain = await contextChain().fromIssue(issueKey, ctx.cloudId);
    return { ok: true, chain: { ...chain, scars: chain.scars.map((s) => scarView(s)) }, ms: Date.now() - started };
  } catch (e) {
    console.error('getChain failed', e);
    return { ok: false, error: (e as Error).message };
  }
});

export const handler = resolver.getDefinitions();
