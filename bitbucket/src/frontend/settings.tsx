// Workspace settings → Forge apps → WhyLine: pair this workspace with a WhyLine core site.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Label, SectionMessage, Spinner, Stack, Text, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';

function App() {
  const [loaded, setLoaded] = useState(false);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [hasSecret, setHasSecret] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    invoke('getSettings').then((r) => {
      const s = r as { url: string; hasSecret: boolean };
      setUrl(s.url); setHasSecret(s.hasSecret); setLoaded(true);
    });
  }, []);

  const save = async () => {
    setBusy(true);
    const r = (await invoke('saveSettings', { url, secret })) as { ok: boolean; error?: string };
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: 'Connected. Open any code file and choose WhyLine ScarMap.' } : { ok: false, text: r.error ?? 'Failed' });
    if (r.ok) { setHasSecret(true); setSecret(''); }
  };

  if (!loaded) return <Spinner label="Loading" />;
  return (
    <Stack space="space.200">
      <Text>Copy both values from Jira: Settings → Apps → WhyLine. Saving tests the connection first.</Text>
      <Stack space="space.050">
        <Label labelFor="bridge-url">Bridge URL</Label>
        <Textfield id="bridge-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://….atlassian-dev.net/…" />
      </Stack>
      <Stack space="space.050">
        <Label labelFor="bridge-secret">Bridge secret</Label>
        <Textfield id="bridge-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)}
          placeholder={hasSecret ? 'Saved. Leave empty to keep it.' : 'Paste the secret'} />
      </Stack>
      <Button appearance="primary" isDisabled={busy || !url} onClick={save}>{busy ? 'Testing…' : 'Test and save'}</Button>
      {msg && <SectionMessage appearance={msg.ok ? 'success' : 'error'}><Text>{msg.text}</Text></SectionMessage>}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
