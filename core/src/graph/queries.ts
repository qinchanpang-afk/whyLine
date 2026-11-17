// GraphQL operations sent through requestTeamworkGraph.
// Raw Cypher is not allowed for new apps: Cypher lives in graph/queries/*.cypher and is
// registered once (npm run register-queries); the app only sends the queryKey.
//
// Selection is deliberately minimal (ARI + __typename). A field that does not exist
// fails the whole operation, so typed fragments are added only after checking the
// schema (npm run twg-schema). Spike S2.

export const PERSISTED_QUERY = /* GraphQL */ `
  query WhyLinePersisted($queryKey: String!, $queryParams: CypherRequestParams, $after: String) {
    customQuery(queryKey: $queryKey, queryParams: $queryParams, first: 25, after: $after) {
      edges {
        node {
          columns {
            key
            value {
              __typename
              ... on CypherQueryResultNode {
                id
                data { __typename }
              }
              ... on CypherQueryResultListNode {
                nodes {
                  id
                  data { __typename }
                }
              }
            }
          }
        }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
`;

/** Env var names holding registered query keys (forge variables set ...). */
export const QUERY_ENV = {
  neighbors: 'TWG_Q_NEIGHBORS',
} as const;
