import api from '@forge/api';
import { ContextChainService } from './chain/service';
import { ForgeJira } from './chain/forge-jira';
import { GraphReader } from './graph/reader';
import { QUERY_ENV } from './graph/queries';
import { KvsScarRepository } from './scars/kvs-repository';
import { ScarService } from './scars/service';

/** Production wiring. Everything that touches the graph runs as the current user. */
export function scarService() {
  return new ScarService(new KvsScarRepository());
}

export function contextChain() {
  const scars = scarService();
  const neighborsQueryKey = process.env[QUERY_ENV.neighbors];
  return new ContextChainService({
    jira: new ForgeJira(),
    graph: neighborsQueryKey
      ? { reader: new GraphReader((q, v) => api.asUser().requestTeamworkGraph(q, v)), neighborsQueryKey }
      : undefined,
    scarsForIncident: async (key) => (await scars.listForIncident(key)).filter((s) => s.status === 'active'),
  });
}
