import React, { useEffect, useState } from 'react';
import ForgeReconciler, { CodeBlock, SectionMessage, Spinner, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

type Result = { ok: true; path: string; commit: string; text: string } | { ok: false; error: string };

type Lang = NonNullable<React.ComponentProps<typeof CodeBlock>['language']>;
const LANG: Record<string, Lang> = { ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx', mjs: 'javascript', py: 'python', go: 'go', java: 'java', kt: 'kotlin', rb: 'ruby', cs: 'csharp', php: 'php' };

function App() {
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => {
    invoke<Result>('getFile').then((r) => setRes(r as Result)).catch((e) => setRes({ ok: false, error: String(e) }));
  }, []);

  if (!res) return <Spinner label="Loading file" />;
  if (!res.ok) return <SectionMessage appearance="error"><Text>{res.error}</Text></SectionMessage>;
  return (
    <CodeBlock
      text={res.text}
      language={LANG[res.path.split('.').pop() ?? ''] ?? 'text'}
      showLineNumbers
    />
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
