// Jira admin page: pair whyline-bitbucket with this site.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Code, Heading, Inline, Label, Lozenge, SectionMessage, Spinner, Stack, Text, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';

type Settings = { ok: true; bridgeUrl: string; secret: string; graphConnected: boolean } | { ok: false; error: string };
type SeedResult = { status?: 'created' | 'already-recorded'; error?: string; scar?: { repo: string; path: string; startLine: number } };

function App() {
  const [s, setS] = useState<Settings | null>(null);
  const [show, setShow] = useState(false);
  const [repo, setRepo] = useState('why_line/payments-gateway');
  const [seed, setSeed] = useState<SeedResult | 'saving' | null>(null);
  const seedScar = () => {
    setSeed('saving');
    invoke<SeedResult>('seedDemoScar', { repo }).then((r) => setSeed(r as SeedResult)).catch((e) => setSeed({ error: String(e) }));
  };
  const load = (fn: string) => invoke<Settings>(fn).then((r) => setS(r as Settings)).catch((e) => setS({ ok: false, error: String(e) }));
  useEffect(() => { load('getSettings'); }, []);

  if (!s) return <Spinner label="Loading WhyLine settings" />;
  if (!s.ok) return <SectionMessage appearance="error"><Text>{s.error}</Text></SectionMessage>;
  return (
    <Stack space="space.300">
      <Heading size="medium">WhyLine</Heading>
      <Stack space="space.100">
        <Heading size="small">1. Connect Bitbucket ScarMap</Heading>
        <Text>In Bitbucket: Workspace settings → Forge apps → WhyLine. Paste these two values.</Text>
        <Text weight="bold">Bridge URL</Text>
        <Code>{s.bridgeUrl}</Code>
        <Text weight="bold">Bridge secret</Text>
        <Inline space="space.100" alignBlock="center">
          <Code>{show ? s.secret : '•'.repeat(24)}</Code>
          <Button appearance="subtle" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</Button>
          <Button appearance="warning" onClick={() => load('rotateSecret')}>Rotate</Button>
        </Inline>
        <Text>Rotating breaks the Bitbucket connection until the new secret is pasted there.</Text>
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Demo: seed the OPS-1 scar</Heading>
        <Text>For sites without Rovo chat. Saves the same scar the Archivist would: line 42 of src/ledger/capture.ts, await sleep(200);, linked to OPS-1 and its evidence.</Text>
        <Label labelFor="seed-repo">Bitbucket repository (workspace/repo-slug)</Label>
        <Textfield id="seed-repo" value={repo} onChange={(e) => setRepo(e.target.value)} />
        <Inline>
          <Button appearance="primary" isDisabled={seed === 'saving'} onClick={seedScar}>Seed demo scar (OPS-1)</Button>
        </Inline>
        {seed === 'saving' && <Spinner label="Saving scar" />}
        {seed && seed !== 'saving' && (seed.error
          ? <SectionMessage appearance="error"><Text>{seed.error}</Text></SectionMessage>
          : <SectionMessage appearance={seed.status === 'created' ? 'success' : 'information'}>
              <Text>{seed.status === 'created' ? 'Scar saved' : 'This scar already exists'}: {seed.scar?.repo} {seed.scar?.path}:{seed.scar?.startLine}.</Text>
            </SectionMessage>)}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">2. Teamwork Graph</Heading>
        <Inline space="space.100" alignBlock="center">
          <Text>Connector</Text>
          <Lozenge appearance={s.graphConnected ? 'success' : 'moved'}>{s.graphConnected ? 'connected' : 'not connected'}</Lozenge>
        </Inline>
        <Text>Connect it in admin.atlassian.com → Apps → your site → Connected apps → WhyLine → Connections. New scars are then pushed as Teamwork Graph documents.</Text>
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
