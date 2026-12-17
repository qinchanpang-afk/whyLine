// jira:issueContext "WhyLine": scars recorded for this incident, then the context chain.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Code, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

type Link = { kind: string; ref: string; title?: string; url?: string; via?: string; sources: string[] };
type Scar = {
  id: string; title: string; rule: string; severity: string; repo: string; path: string; startLine: number; endLine: number;
  snippet: string; incident: { incidentKey: string; priority?: string; downtimeMinutes?: number; impact?: { amount?: number; currency?: string } };
};
type Result =
  | { ok: true; ms: number; chain: { root: string; incidents: string[]; links: Link[]; scars: Scar[]; gaps: string[]; graph: { enabled: boolean; queried: number; nodes: number } } }
  | { ok: false; error: string };

const ORDER = ['code', 'incident', 'jira-issue', 'confluence-page', 'person', 'team', 'other'];
const LABEL: Record<string, string> = {
  code: 'Code', incident: 'Incidents', 'jira-issue': 'Jira issues', 'confluence-page': 'Confluence', person: 'People', team: 'Teams', other: 'Other graph nodes',
};

function App() {
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => {
    invoke<Result>('getChain').then((r) => setRes(r as Result)).catch((e) => setRes({ ok: false, error: String(e) }));
  }, []);

  if (!res) return <Spinner label="Walking the graph" />;
  if (!res.ok) return <SectionMessage appearance="error"><Text>{res.error}</Text></SectionMessage>;

  const { chain } = res;
  return (
    <Stack space="space.200">
      {chain.scars.map((s) => (
        <Box key={s.id} padding="space.100" backgroundColor="color.background.warning">
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center">
              <Lozenge appearance="removed" isBold>scar · {s.severity}</Lozenge>
              <Link href={`https://bitbucket.org/${s.repo}/src/HEAD/${s.path}#lines-${s.startLine}`} openNewTab>{s.path}:{s.startLine}</Link>
            </Inline>
            <Code>{s.snippet}</Code>
            <Text weight="medium">{s.rule}</Text>
          </Stack>
        </Box>
      ))}
      <Text>
        {chain.links.length} links in {res.ms} ms. Graph: {chain.graph.enabled ? `${chain.graph.nodes} nodes from ${chain.graph.queried} queries` : 'off'}
      </Text>
      {ORDER.filter((k) => chain.links.some((l) => l.kind === k)).map((kind) => (
        <Stack key={kind} space="space.050">
          <Heading size="xsmall">{LABEL[kind]}</Heading>
          {chain.links.filter((l) => l.kind === kind).map((l) => (
            <Inline key={l.kind + l.ref} space="space.100" alignBlock="center">
              {l.url ? <Link href={l.url} openNewTab>{l.title ?? l.ref}</Link> : <Text>{l.title ?? l.ref}</Text>}
              {l.sources.map((s) => (
                <Lozenge key={s} appearance={s === 'graph' ? 'success' : s === 'kvs' ? 'new' : 'default'}>{s}</Lozenge>
              ))}
              {l.via ? <Text>{l.via}</Text> : null}
            </Inline>
          ))}
        </Stack>
      ))}
      {chain.gaps.length > 0 && (
        <SectionMessage appearance="warning" title="Gaps">
          {chain.gaps.map((g) => <Text key={g}>{g}</Text>)}
        </SectionMessage>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
