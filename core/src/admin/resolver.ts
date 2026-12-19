// Jira admin page: shows the bridge URL + secret that a Bitbucket workspace admin pastes
// into whyline-bitbucket, and the Teamwork Graph connection status.
import Resolver from '@forge/resolver';
import { webTrigger } from '@forge/api';
import { ForgeJira } from '../chain/forge-jira';
import { graphConnectionId } from '../graph/writer';
import { getBridgeSecret, rotateBridgeSecret } from '../bridge/secret';
import { saveScar } from '../rovo/actions';

const resolver = new Resolver();

async function settings(rotate: boolean) {
  if (!(await new ForgeJira().isAdmin())) return { ok: false, error: 'Only Jira administrators can see the bridge secret.' };
  const secret = (!rotate && (await getBridgeSecret())) || (await rotateBridgeSecret());
  return {
    ok: true,
    bridgeUrl: await webTrigger.getUrl('bitbucket-bridge'),
    secret,
    graphConnected: Boolean(await graphConnectionId()),
  };
}

resolver.define('getSettings', () => settings(false));
resolver.define('rotateSecret', () => settings(true));

// Demo fallback for sites without Rovo chat: same path as the Archivist's save-scar action.
resolver.define('seedDemoScar', async ({ payload, context }) => {
  if (!(await new ForgeJira().isAdmin())) return { error: 'Only Jira administrators can seed the demo scar.' };
  return saveScar({
    incidentKey: 'OPS-1',
    repo: payload?.repo,
    path: 'src/ledger/capture.ts',
    startLine: 42,
    lineText: 'await sleep(200);',
    rule: 'Wait 200 ms before retrying a timed-out capture. Removing it lets the retry land inside the processor de-duplication gap and double-charges cards.',
    removalCondition: 'Idempotency keys on capture requests have shipped.',
    context: { accountId: context.accountId },
  });
});

export const handler = resolver.getDefinitions();
