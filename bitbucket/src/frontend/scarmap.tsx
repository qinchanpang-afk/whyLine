// WhyLine ScarMap: the file with scar lines highlighted, a scar strip above it, and a detail
// card per scar (incident, impact, rule, related work, postmortem/ADR links).
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, Code, CodeBlock, Heading, Inline, Link, Lozenge, Modal, ModalBody, ModalFooter, ModalHeader,
  ModalTitle, ModalTransition, SectionMessage, Spinner, Stack, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

type Evidence = { kind: string; ref: string; title?: string; url?: string };
type Scar = {
  id: string; title: string; rule: string; severity: 'critical' | 'high' | 'medium' | 'low'; summary?: string; removalCondition?: string;
  incident: { incidentKey: string; priority?: string; downtimeMinutes?: number; impact?: { amount?: number; currency?: string; description?: string } };
  startLine: number; endLine: number; anchorMatch: 'exact' | 'relocated' | 'stale'; recordedLines: { start: number; end: number };
  evidence: Evidence[]; createdAt: string;
};
type Bridge = { state: 'ok'; data: { scars: Scar[] } } | { state: 'not-configured' } | { state: 'error'; error: string };
type Result = { ok: true; path: string; commit: string; repo?: string; text: string; bridge: Bridge } | { ok: false; error: string };

type Lang = NonNullable<React.ComponentProps<typeof CodeBlock>['language']>;
const LANG: Record<string, Lang> = { ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx', mjs: 'javascript', py: 'python', go: 'go', java: 'java', kt: 'kotlin', rb: 'ruby', cs: 'csharp', php: 'php' };

const lines = (s: Scar) => (s.startLine === s.endLine ? `${s.startLine}` : `${s.startLine}-${s.endLine}`);
const money = (i: Scar['incident']) => i.impact?.amount !== undefined
  ? i.impact.amount.toLocaleString('en-US', { style: 'currency', currency: i.impact.currency ?? 'USD', maximumFractionDigits: 0 })
  : undefined;
const duration = (m?: number) => (m === undefined ? undefined : m >= 60 ? `${+(m / 60).toFixed(1)} h down` : `${m} min down`);
const sevLozenge = (s: Scar['severity']) => (s === 'critical' || s === 'high' ? 'removed' : s === 'medium' ? 'moved' : 'default');

function ScarCard({ scar, onClose }: { scar: Scar; onClose: () => void }) {
  const i = scar.incident;
  const incident = scar.evidence.find((e) => e.ref === i.incidentKey);
  const related = scar.evidence.filter((e) => e.kind === 'jira-issue' && e.ref !== i.incidentKey);
  const docs = scar.evidence.filter((e) => e.kind === 'confluence-page');
  const facts = [i.priority, money(i), duration(i.downtimeMinutes)].filter(Boolean).join(' · ');
  return (
    <Modal onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>Line {lines(scar)}: {scar.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <Stack space="space.200">
          <SectionMessage appearance="warning" title="Rule">
            <Text>{scar.rule}</Text>
          </SectionMessage>
          <Stack space="space.050">
            <Heading size="xsmall">Why it exists</Heading>
            <Inline space="space.100" alignBlock="center">
              {incident?.url ? <Link href={incident.url} openNewTab>{i.incidentKey}</Link> : <Text>{i.incidentKey}</Text>}
              {facts ? <Lozenge appearance="removed" isBold>{facts}</Lozenge> : null}
            </Inline>
            {incident?.title ? <Text>{incident.title}</Text> : null}
            {scar.summary ? <Text>{scar.summary}</Text> : null}
          </Stack>
          {related.length > 0 && (
            <Stack space="space.050">
              <Heading size="xsmall">Related work</Heading>
              {related.map((e) => (
                <Inline key={e.ref} space="space.100">
                  {e.url ? <Link href={e.url} openNewTab>{e.ref}</Link> : <Text>{e.ref}</Text>}
                  <Text>{e.title ?? ''}</Text>
                </Inline>
              ))}
            </Stack>
          )}
          {docs.length > 0 && (
            <Stack space="space.050">
              <Heading size="xsmall">Postmortems and decisions</Heading>
              {docs.map((e) => (e.url ? <Link key={e.ref} href={e.url} openNewTab>{e.title ?? e.ref}</Link> : <Text key={e.ref}>{e.title ?? e.ref}</Text>))}
            </Stack>
          )}
          {scar.removalCondition ? <Text>Safe to remove when: {scar.removalCondition}</Text> : null}
          {scar.anchorMatch === 'relocated' && (
            <Text>Recorded at line {scar.recordedLines.start}; the code has since moved to line {scar.startLine}.</Text>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button appearance="primary" onClick={onClose}>Close</Button>
      </ModalFooter>
    </Modal>
  );
}

function App() {
  const [res, setRes] = useState<Result | null>(null);
  const [open, setOpen] = useState<Scar | null>(null);
  useEffect(() => {
    invoke('getScarMap').then((r) => setRes(r as Result)).catch((e) => setRes({ ok: false, error: String(e) }));
  }, []);

  if (!res) return <Spinner label="Loading file and scars" />;
  if (!res.ok) return <SectionMessage appearance="error"><Text>{res.error}</Text></SectionMessage>;

  // Stale = the recorded code is not in this version of the file; don't point at a wrong line.
  const all = res.bridge.state === 'ok' ? res.bridge.data.scars : [];
  const scars = all.filter((s) => s.anchorMatch !== 'stale');
  const stale = all.length - scars.length;
  const highlight = scars.map(lines).join(',');

  return (
    <Stack space="space.200">
      {res.bridge.state === 'not-configured' && (
        <SectionMessage appearance="information" title="Connect WhyLine core to see scars">
          <Text>A workspace admin opens Workspace settings → Forge apps → WhyLine and pastes the bridge URL and secret from Jira settings → Apps → WhyLine.</Text>
        </SectionMessage>
      )}
      {res.bridge.state === 'error' && (
        <SectionMessage appearance="warning" title="Scars unavailable"><Text>{res.bridge.error}</Text></SectionMessage>
      )}
      {res.bridge.state === 'ok' && scars.length === 0 && (
        <Text>No scars recorded for this file{stale ? ` in this version (${stale} recorded on code that is not here)` : ''}.</Text>
      )}
      {scars.length > 0 && (
        <Box padding="space.150" backgroundColor="color.background.warning">
          <Stack space="space.100">
            <Text weight="bold">{scars.length === 1 ? '1 scar' : `${scars.length} scars`} in this file: these lines exist because something broke.</Text>
            {scars.map((s) => (
              <Inline key={s.id} space="space.100" alignBlock="center">
                <Lozenge appearance={sevLozenge(s.severity)} isBold>{s.severity}</Lozenge>
                <Code>{`L${lines(s)}`}</Code>
                <Text weight="medium">{s.incident.incidentKey}</Text>
                <Text>{s.rule}</Text>
                <Button appearance="primary" spacing="compact" onClick={() => setOpen(s)}>Why?</Button>
              </Inline>
            ))}
          </Stack>
        </Box>
      )}
      <CodeBlock
        text={res.text}
        language={LANG[res.path.split('.').pop() ?? ''] ?? 'text'}
        showLineNumbers
        {...(highlight ? { highlight, highlightedStartText: 'Scar start', highlightedEndText: 'Scar end' } : {})}
      />
      <ModalTransition>{open ? <ScarCard scar={open} onClose={() => setOpen(null)} /> : null}</ModalTransition>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
