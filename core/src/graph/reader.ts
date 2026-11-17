import { PERSISTED_QUERY } from './queries';
import { parseAri, type ParsedAri } from './ari';

export interface GraphNode extends ParsedAri {
  typename?: string;
}

/** Transport so the reader can be tested without Forge. Matches api.asUser().requestTeamworkGraph. */
export type TwgTransport = (query: string, variables: Record<string, unknown>) => Promise<{ status: number; json(): Promise<any> }>;

export class GraphError extends Error {
  constructor(message: string, public readonly codes: string[] = []) {
    super(message);
  }
  get retryable() {
    return this.codes.includes('QUERY_NOT_FOUND');
  }
}

const MAX_PAGES = 4;

export class GraphReader {
  constructor(private readonly transport: TwgTransport) {}

  /**
   * Runs a persisted Cypher query and returns every node in every column.
   * Throws on GraphQL errors even when HTTP status is 200 (the API does that).
   */
  async runPersisted(queryKey: string, queryParams: Record<string, unknown>): Promise<GraphNode[]> {
    const nodes = new Map<string, GraphNode>();
    let after: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await this.transport(PERSISTED_QUERY, { queryKey, queryParams, ...(after ? { after } : {}) });
      const body = await res.json().catch(() => ({}));
      if (res.status >= 400 || body.errors?.length) {
        const errors: any[] = body.errors ?? [];
        const codes = errors.map((e) => e.extensions?.errorType ?? e.extensions?.code ?? e.code).filter(Boolean);
        const msg = errors.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
        throw new GraphError(`Teamwork Graph query failed: ${msg}`, codes);
      }
      const conn = body.data?.customQuery;
      for (const edge of conn?.edges ?? []) {
        for (const col of edge.node?.columns ?? []) {
          const v = col.value ?? {};
          const items = v.nodes ?? (v.id ? [v] : []);
          for (const item of items) {
            if (!item?.id || nodes.has(item.id)) continue;
            nodes.set(item.id, { ...parseAri(item.id), typename: item.data?.__typename });
          }
        }
      }
      if (!conn?.pageInfo?.hasNextPage) break;
      after = conn.pageInfo.endCursor;
    }
    return [...nodes.values()];
  }
}
