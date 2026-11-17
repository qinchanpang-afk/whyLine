// Six months of history for the payments-gateway repo, built locally with real
// backdated commits (Bitbucket REST cannot backdate). Commit messages carry the
// real Jira keys so Bitbucket <-> Jira linking works once the integration is on.

const AUTHORS = {
  priya: { name: 'Priya Raman', email: 'priya.raman@lumenpay.example' }, // tech lead
  marco: { name: 'Marco Ruiz', email: 'marco.ruiz@lumenpay.example' },
  dana: { name: 'Dana Okafor', email: 'dana.okafor@lumenpay.example' }, // on-call
  wei: { name: 'Wei Chen', email: 'wei.chen@lumenpay.example' },
};

// --------------------------------------------------------------------------
// File templates
// --------------------------------------------------------------------------

function captureTs(s) {
  const imports = [
    s.retry
      ? (s.refactor
        ? "import { ProcessorClient, ProcessorTimeoutError, ProcessorCaptureResponse } from '../processor/client';"
        : "import { ProcessorClient, ProcessorTimeoutError } from '../processor/client';")
      : "import { ProcessorClient } from '../processor/client';",
    "import { Ledger } from './ledger';",
    s.logging && "import { logger } from '../util/logger';",
    s.metrics && "import { metrics } from '../util/metrics';",
    s.backoff && "import { sleep } from '../util/sleep';",
  ].filter(Boolean);

  const types = `export interface CaptureRequest {
  paymentId: string;
  amountMinor: number;
  currency: string;
}

export interface CaptureResult {
  paymentId: string;
  status: 'captured' | 'failed';
  processorRef?: string;
}`;

  const record = '  await ledger.recordCapture(req.paymentId, res.reference, req.amountMinor, req.currency);';
  const tail = [
    s.metrics && "  metrics.histogram('capture.latency_ms', Date.now() - started);",
    s.logging && "  logger.info('capture.succeeded', { paymentId: req.paymentId, processorRef: res.reference });",
    "  return { paymentId: req.paymentId, status: 'captured', processorRef: res.reference };",
  ].filter(Boolean);

  const signature = `export async function capturePayment(
  processor: ProcessorClient,
  ledger: Ledger,
  req: CaptureRequest,
): Promise<CaptureResult> {`;

  let body;
  if (s.refactor) {
    body = `${signature}
${s.metrics ? '  const started = Date.now();\n' : ''}  const res = await captureWithRetry(processor, req);
${record}
${tail.join('\n')}
}

async function captureWithRetry(
  processor: ProcessorClient,
  req: CaptureRequest,
): Promise<ProcessorCaptureResponse> {
  try {
    return await processor.capture(req);
  } catch (err) {
    if (!(err instanceof ProcessorTimeoutError)) throw err;
${s.logging ? "    logger.warn('capture.timeout_retry', { paymentId: req.paymentId });\n" : ''}${s.metrics ? "    metrics.increment('capture.retry');\n" : ''}    await sleep(200);
    return await processor.capture(req);
  }
}`;
  } else if (s.retry) {
    body = `${signature}
${s.metrics ? '  const started = Date.now();\n' : ''}  let res;
  try {
    res = await processor.capture(req);
  } catch (err) {
    if (!(err instanceof ProcessorTimeoutError)) throw err;
${s.logging ? "    logger.warn('capture.timeout_retry', { paymentId: req.paymentId });\n" : ''}${s.metrics ? "    metrics.increment('capture.retry');\n" : ''}${s.backoff ? '    await sleep(200);\n' : ''}    res = await processor.capture(req);
  }
${record}
${tail.join('\n')}
}`;
  } else {
    body = `${signature}
  const res = await processor.capture(req);
${record}
${tail.join('\n')}
}`;
  }
  return `${imports.join('\n')}\n\n${types}\n\n${body}\n`;
}

function dispatchTs(s) {
  const schedule = s.jitter
    ? `export function nextAttemptAt(attempt: number, now = Date.now()): number {
  const base = Math.min(2 ** attempt * 1000, MAX_DELAY_MS);
  return now + base + Math.floor(Math.random() * 1000);
}`
    : `export function nextAttemptAt(attempt: number, now = Date.now()): number {
  return now + Math.min(2 ** attempt * 1000, MAX_DELAY_MS);
}`;
  return `import { signPayload } from './sign';

export interface WebhookDelivery {
  merchantId: string;
  url: string;
  event: string;
  payload: unknown;
  attempt: number;
}

${s.retries ? 'const MAX_ATTEMPTS = 8;\nconst MAX_DELAY_MS = 15 * 60 * 1000;\n\n' + schedule + '\n\n' : ''}export async function deliver(d: WebhookDelivery, secret: string): Promise<boolean> {
  const body = JSON.stringify({ event: d.event, data: d.payload });
  const res = await fetch(d.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-lumen-signature': signPayload(body, secret) },
    body,
  });
${s.retries ? '  if (!res.ok && d.attempt + 1 < MAX_ATTEMPTS) {\n    await scheduleRetry({ ...d, attempt: d.attempt + 1 }, nextAttemptAt(d.attempt + 1));\n  }\n' : ''}  return res.ok;
}
${s.retries ? `
async function scheduleRetry(d: WebhookDelivery, at: number): Promise<void> {
  // Persisted by the worker queue; see src/webhooks/queue.ts
  await import('./queue').then((q) => q.enqueue(d, at));
}
` : ''}`;
}

const FILES = {
  'package.json': (v) => `{
  "name": "payments-gateway",
  "version": "${v}",
  "private": true,
  "scripts": { "build": "tsc -p .", "test": "vitest run" },
  "dependencies": {},
  "devDependencies": { "typescript": "^5.6.0", "vitest": "^2.1.0" }
}
`,
  'tsconfig.json': () => `{
  "compilerOptions": { "target": "ES2022", "module": "NodeNext", "strict": true, "outDir": "dist" },
  "include": ["src"]
}
`,
  'src/util/sleep.ts': () => `export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));\n`,
  'src/util/logger.ts': () => `type Fields = Record<string, unknown>;

function write(level: string, msg: string, fields: Fields = {}) {
  process.stdout.write(JSON.stringify({ level, msg, ts: new Date().toISOString(), ...fields }) + '\\n');
}

export const logger = {
  info: (msg: string, f?: Fields) => write('info', msg, f),
  warn: (msg: string, f?: Fields) => write('warn', msg, f),
  error: (msg: string, f?: Fields) => write('error', msg, f),
};
`,
  'src/util/metrics.ts': () => `const counters = new Map<string, number>();

export const metrics = {
  increment(name: string, by = 1) {
    counters.set(name, (counters.get(name) ?? 0) + by);
  },
  histogram(name: string, value: number) {
    // Exported to the metrics agent by the sidecar
    counters.set(name + '.last', value);
  },
};
`,
  'src/processor/client.ts': () => `export class ProcessorTimeoutError extends Error {}

export interface ProcessorCaptureResponse {
  reference: string;
  status: 'captured';
}

export class ProcessorClient {
  constructor(private baseUrl: string, private apiKey: string, private timeoutMs = 1500) {}

  async capture(req: { paymentId: string; amountMinor: number; currency: string }): Promise<ProcessorCaptureResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(\`\${this.baseUrl}/v2/captures\`, {
        method: 'POST',
        headers: { authorization: \`Bearer \${this.apiKey}\`, 'content-type': 'application/json' },
        body: JSON.stringify(req),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(\`processor capture failed: \${res.status}\`);
      return (await res.json()) as ProcessorCaptureResponse;
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw new ProcessorTimeoutError('capture timed out');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}
`,
  'src/ledger/ledger.ts': (s) => `export interface Ledger {
  recordCapture(paymentId: string, processorRef: string, amountMinor: number, currency: string): Promise<void>;
  recordRefund(paymentId: string, amountMinor: number, currency: string): Promise<void>;
}
${s.minorUnits ? `
import { minorUnits } from '../util/currency';

export function toMajor(amountMinor: number, currency: string): number {
  return amountMinor / 10 ** minorUnits(currency);
}
` : `
export function toMajor(amountMinor: number, _currency: string): number {
  return amountMinor / 100;
}
`}`,
  'src/util/currency.ts': () => `const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'VND', 'CLP']);
const THREE_DECIMAL = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND']);

export function minorUnits(currency: string): number {
  if (ZERO_DECIMAL.has(currency)) return 0;
  if (THREE_DECIMAL.has(currency)) return 3;
  return 2;
}
`,
  'src/ledger/refund.ts': () => `import { Ledger } from './ledger';

export async function refundPayment(ledger: Ledger, paymentId: string, amountMinor: number, currency: string) {
  if (amountMinor <= 0) throw new Error('refund amount must be positive');
  await ledger.recordRefund(paymentId, amountMinor, currency);
  return { paymentId, refundedMinor: amountMinor };
}
`,
  'src/webhooks/sign.ts': () => `import { createHmac } from 'node:crypto';

export function signPayload(body: string, secret: string): string {
  return 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
}
`,
  'src/webhooks/queue.ts': () => `import type { WebhookDelivery } from './dispatch';

const pending: Array<{ d: WebhookDelivery; at: number }> = [];

export async function enqueue(d: WebhookDelivery, at: number) {
  pending.push({ d, at });
}

export function due(now = Date.now()) {
  return pending.filter((p) => p.at <= now);
}
`,
  'src/api/rateLimit.ts': () => `const WINDOW_MS = 60_000;
const LIMIT = 300;
const hits = new Map<string, number[]>();

export function allow(apiKey: string, now = Date.now()): boolean {
  const recent = (hits.get(apiKey) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(apiKey, recent);
  return recent.length <= LIMIT;
}
`,
  'src/api/routes.ts': (s) => `import { capturePayment } from '../ledger/capture';
${s.refunds ? "import { refundPayment } from '../ledger/refund';\n" : ''}${s.rateLimit ? "import { allow } from './rateLimit';\n" : ''}
export const routes = {
  'POST /payments/:id/capture': capturePayment,
${s.refunds ? "  'POST /payments/:id/refunds': refundPayment,\n" : ''}};
${s.rateLimit ? '\nexport const guard = allow;\n' : ''}`,
  'test/capture.test.ts': (s) => `import { describe, it, expect, vi } from 'vitest';
import { capturePayment } from '../src/ledger/capture';
import { ProcessorTimeoutError } from '../src/processor/client';

const ledger = { recordCapture: vi.fn(), recordRefund: vi.fn() };
const req = { paymentId: 'pay_1', amountMinor: 1000, currency: 'USD' };

describe('capturePayment', () => {
  it('captures and records', async () => {
    const processor = { capture: vi.fn().mockResolvedValue({ reference: 'ch_1', status: 'captured' }) };
    const res = await capturePayment(processor as any, ledger as any, req);
    expect(res.status).toBe('captured');
  });
${s.retry ? `
  it('retries once on timeout', async () => {
${s.fakeTimers ? '    vi.useFakeTimers({ shouldAdvanceTime: true });\n' : ''}    const processor = {
      capture: vi.fn()
        .mockRejectedValueOnce(new ProcessorTimeoutError('t'))
        .mockResolvedValueOnce({ reference: 'ch_2', status: 'captured' }),
    };
    const res = await capturePayment(processor as any, ledger as any, req);
    expect(processor.capture).toHaveBeenCalledTimes(2);
    expect(res.processorRef).toBe('ch_2');
${s.fakeTimers ? '    vi.useRealTimers();\n' : ''}  });
` : ''}});
`,
  'CODEOWNERS': () => `# Default reviewers
*                       @lumenpay/payments-eng
src/ledger/             @lumenpay/payments-leads
src/webhooks/           @lumenpay/platform
`,
};

// --------------------------------------------------------------------------
// Timeline
// --------------------------------------------------------------------------

/**
 * @param {{ key: (id: string) => string }} ctx
 * @returns {Array<{ date: string, author: object, message: string, files: Record<string,string> }>}
 */
export function buildTimeline(ctx) {
  const K = (id) => ctx.key(id);
  const s = {
    version: [0, 1, 0],
    retry: false, backoff: false, logging: false, metrics: false, refactor: false,
    refunds: false, rateLimit: false, minorUnits: false, fakeTimers: false,
    retries: false, jitter: false,
  };
  const files = {};
  const changelog = ['# Changelog', ''];
  const readme = ['# payments-gateway', '', 'Card capture, refunds and merchant webhooks for Lumen Pay.', ''];
  const commits = [];

  const v = () => s.version.join('.');
  const render = (...paths) => {
    for (const p of paths) {
      const f = FILES[p];
      files[p] = p === 'src/ledger/capture.ts' ? captureTs(s)
        : p === 'src/webhooks/dispatch.ts' ? dispatchTs(s)
        : p === 'package.json' ? f(v())
        : f(s);
    }
  };
  const commit = (date, who, message, mutate) => {
    mutate?.();
    commits.push({ date, author: AUTHORS[who], message, files: { ...files } });
  };
  const release = (date, who, notes) => commit(date, who, `chore: release ${bump()}`, () => {
    changelog.splice(2, 0, `## ${v()}`, ...notes.map((n) => `- ${n}`), '');
    files['CHANGELOG.md'] = changelog.join('\n') + '\n';
    render('package.json');
  });
  function bump() {
    s.version[1] += 1;
    s.version[2] = 0;
    return v();
  }
  const doc = (date, who, message, lines) => commit(date, who, message, () => {
    readme.push(...lines, '');
    files['README.md'] = readme.join('\n') + '\n';
  });

  // ---- May / June: bootstrap ------------------------------------------------
  commit('2026-05-18T09:12:00+00:00', 'priya', `${K('pay-setup')} bootstrap payments-gateway`, () => {
    files['README.md'] = readme.join('\n') + '\n';
    files['CHANGELOG.md'] = changelog.join('\n') + '\n';
    render('package.json', 'tsconfig.json', 'src/util/sleep.ts');
  });
  commit('2026-05-19T14:40:00+00:00', 'priya', `${K('pay-setup')} add CODEOWNERS`, () => render('CODEOWNERS'));
  commit('2026-05-26T10:05:00+00:00', 'marco', `${K('pay-processor-client')} processor client with 1.5s timeout`, () => render('src/processor/client.ts'));
  commit('2026-06-02T11:30:00+00:00', 'priya', `${K('pay-ledger')} ledger interface`, () => render('src/ledger/ledger.ts'));
  commit('2026-06-08T16:20:00+00:00', 'marco', `${K('pay-capture')} capture authorized payments`, () => render('src/ledger/capture.ts', 'src/api/routes.ts'));
  commit('2026-06-09T09:45:00+00:00', 'marco', `${K('pay-capture')} capture tests`, () => render('test/capture.test.ts'));
  release('2026-06-10T08:00:00+00:00', 'priya', ['Capture authorized payments']);
  commit('2026-06-17T13:10:00+00:00', 'marco', `${K('pay-refunds')} partial and full refunds`, () => { s.refunds = true; render('src/ledger/refund.ts', 'src/api/routes.ts'); });
  doc('2026-06-18T10:00:00+00:00', 'priya', `${K('pay-docs')} document capture and refund flows`, ['## Capture', '', 'POST /payments/:id/capture captures an authorized payment.', '', '## Refunds', '', 'POST /payments/:id/refunds refunds part or all of a capture.']);
  release('2026-06-22T08:00:00+00:00', 'priya', ['Refunds API']);
  commit('2026-06-29T15:55:00+00:00', 'wei', `${K('pay-currency-table')} ISO 4217 minor units`, () => render('src/util/currency.ts'));
  commit('2026-07-01T10:25:00+00:00', 'dana', `${K('pay-jpy-rounding')} use currency minor units in ledger`, () => { s.minorUnits = true; render('src/ledger/ledger.ts'); });
  release('2026-07-02T08:00:00+00:00', 'priya', ['Fix JPY rounding in ledger']);

  // ---- July: webhooks --------------------------------------------------------
  commit('2026-07-08T12:00:00+00:00', 'dana', `${K('pay-webhook-sig')} HMAC-SHA256 webhook signatures`, () => render('src/webhooks/sign.ts'));
  commit('2026-07-10T17:35:00+00:00', 'dana', `${K('pay-webhooks')} deliver merchant webhooks`, () => render('src/webhooks/dispatch.ts'));
  doc('2026-07-13T09:30:00+00:00', 'dana', `${K('pay-docs')} document webhooks`, ['## Webhooks', '', 'Payloads are signed with HMAC-SHA256 in the x-lumen-signature header.']);
  release('2026-07-14T08:00:00+00:00', 'priya', ['Merchant webhooks']);
  commit('2026-07-21T11:45:00+00:00', 'marco', `${K('pay-rate-limit')} per-key rate limit`, () => { s.rateLimit = true; render('src/api/rateLimit.ts', 'src/api/routes.ts'); });
  release('2026-07-23T08:00:00+00:00', 'priya', ['Rate limit merchant API (300 req/min per key)']);
  commit('2026-07-30T14:05:00+00:00', 'priya', `${K('pay-node22')} upgrade to Node 22`, () => {
    files['.nvmrc'] = '22\n';
  });

  // ---- August: the retry that caused the incident ---------------------------
  commit('2026-08-11T16:48:00+00:00', 'marco', `${K('pay-retry-capture')} retry capture once on processor timeout`, () => { s.retry = true; render('src/ledger/capture.ts'); });
  commit('2026-08-11T17:20:00+00:00', 'marco', `${K('pay-retry-capture')} test retry path`, () => render('test/capture.test.ts'));
  release('2026-08-12T08:00:00+00:00', 'priya', ['Retry capture once on processor timeout']);
  commit('2026-08-20T10:10:00+00:00', 'dana', `${K('pay-webhook-retries')} retry failed webhook deliveries with backoff`, () => { s.retries = true; render('src/webhooks/dispatch.ts', 'src/webhooks/queue.ts'); });
  release('2026-08-24T08:00:00+00:00', 'priya', ['Retry failed webhook deliveries']);

  // ---- 2026-09-14: OPS incident; hotfix during the incident -------------------
  commit('2026-09-14T15:28:00+00:00', 'dana',
    `${K('pay-capture-backoff')} add 200ms backoff before capture retry\n\nSee ${K('ops-double-capture')}. The processor needs ~150ms before its\nde-dup window sees an in-flight capture.`,
    () => { s.backoff = true; render('src/ledger/capture.ts', 'src/util/sleep.ts'); });
  release('2026-09-14T15:40:00+00:00', 'dana', ['Hotfix: backoff before capture retry']);
  commit('2026-09-16T09:15:00+00:00', 'marco', `${K('pay-flaky-test')} use fake timers in capture retry test`, () => { s.fakeTimers = true; render('test/capture.test.ts'); });

  // ---- October / November: changes that move the scar around --------------------
  commit('2026-10-05T13:30:00+00:00', 'wei', `${K('pay-logging')} structured logger`, () => render('src/util/logger.ts'));
  commit('2026-10-05T15:02:00+00:00', 'wei', `${K('pay-logging')} log capture path`, () => { s.logging = true; render('src/ledger/capture.ts'); });
  release('2026-10-06T08:00:00+00:00', 'priya', ['Structured logging']);
  commit('2026-10-21T11:40:00+00:00', 'marco', `${K('pay-metrics')} capture latency and retry metrics`, () => { s.metrics = true; render('src/util/metrics.ts', 'src/ledger/capture.ts'); });
  release('2026-10-22T08:00:00+00:00', 'priya', ['Capture metrics']);
  commit('2026-11-03T10:55:00+00:00', 'marco', `${K('pay-capture-refactor')} extract captureWithRetry helper`, () => { s.refactor = true; render('src/ledger/capture.ts'); });
  release('2026-11-04T08:00:00+00:00', 'priya', ['Refactor capture retry']);
  commit('2026-11-09T08:44:00+00:00', 'dana',
    `${K('pay-webhook-jitter')} add jitter to webhook retries\n\nSee ${K('ops-webhook-storm')}.`,
    () => { s.jitter = true; render('src/webhooks/dispatch.ts'); });
  release('2026-11-09T09:00:00+00:00', 'dana', ['Hotfix: jitter webhook retries']);
  doc('2026-11-16T10:00:00+00:00', 'priya', `${K('pay-docs')} document retry behaviour`, ['## Retries', '', 'Timed-out captures are retried once. Failed webhooks are retried up to 8 times.']);

  return commits;
}

/** Path of the line that matters, for README/demo instructions. */
export const SCAR_FILE = 'src/ledger/capture.ts';
export const SCAR_LINE_TEXT = 'await sleep(200);';
