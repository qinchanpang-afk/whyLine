// Jira admin page: pair whyline-bitbucket with this site.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Code, Heading, Inline, Label, Lozenge, SectionMessage, Spinner, Stack, Text, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';

type Settings = { ok: true; bridgeUrl: string; secret: string; graphConnected: boolean } | { ok: false; error: string };
type ScarRow = { id: string; status: string; title: string; repo: string; path: string; startLine: number; rule: string; graphSync: string };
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
  const [incident, setIncident] = useState('');
  const [rows, setRows] = useState<ScarRow[] | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: string, payload: Record<string, unknown>, done: (r: any) => void) =>
    (invoke(fn, payload) as Promise<any>).then((r) => (r?.error ? setNote({ ok: false, text: r.error }) : done(r))).catch((e) => setNote({ ok: false, text: String(e) }));
  const findScars = () => { setNote(null); run('listScars', { incidentKey: incident }, (r) => setRows(r.scars)); };
  const retire = (id: string) => run('retireScar', { scarId: id }, () => { setNote({ ok: true, text: 'Scar retired.' }); findScars(); });
  const resync = () => run('resyncGraph', {}, (r) => setNote({ ok: true, text: `Synced ${r.synced}. Still waiting: ${r.remaining}.` }));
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
        <Heading size="small">Manage scars</Heading>
        <Text>Find the scars of an incident. Retiring one stops it from showing in ScarMap and from blocking changes.</Text>
        <Label labelFor="manage-incident">Incident key</Label>
        <Inline space="space.100" alignBlock="center">
          <Textfield id="manage-incident" value={incident} onChange={(e) => setIncident(e.target.value)} placeholder="OPS-1" />
          <Button isDisabled={!incident} onClick={findScars}>Find scars</Button>
        </Inline>
        {rows && rows.length === 0 && <Text>No scars for this incident.</Text>}
        {rows?.map((r) => (
          <Inline key={r.id} space="space.100" alignBlock="center">
            <Lozenge appearance={r.status === 'active' ? 'success' : 'default'}>{r.status}</Lozenge>
            <Text>{r.repo} {r.path}:{r.startLine}. {r.rule}</Text>
            {r.status === 'active' && <Button appearance="danger" spacing="compact" onClick={() => retire(r.id)}>Retire</Button>}
          </Inline>
        ))}
        {note && <SectionMessage appearance={note.ok ? 'success' : 'error'}><Text>{note.text}</Text></SectionMessage>}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">2. Teamwork Graph</Heading>
        <Inline space="space.100" alignBlock="center">
          <Text>Connector</Text>
          <Lozenge appearance={s.graphConnected ? 'success' : 'moved'}>{s.graphConnected ? 'connected' : 'not connected'}</Lozenge>
        </Inline>
        <Inline><Button onClick={resync}>Resync scars that are not in the graph yet</Button></Inline>
        <Text>Connect it in admin.atlassian.com → Apps → your site → Connected apps → WhyLine → Connections. New scars are then pushed as Teamwork Graph documents.</Text>
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
