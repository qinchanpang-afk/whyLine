// Jira admin page: shows the bridge URL + secret that a Bitbucket workspace admin pastes
// into whyline-bitbucket, and the Teamwork Graph connection status.
import Resolver from '@forge/resolver';
import { webTrigger } from '@forge/api';
import { ForgeJira } from '../chain/forge-jira';
import { graphConnectionId } from '../graph/writer';
import { getBridgeSecret, rotateBridgeSecret } from '../bridge/secret';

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

export const handler = resolver.getDefinitions();
