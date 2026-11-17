// The fictional company: Lumen Pay, a small card-payments startup.
// Everything here is staged seed data; nothing in the WhyLine app reads this file.
import { doc, p, h, ul, code } from './adf.mjs';

// ---------------------------------------------------------------------------
// Jira software issues (project PAY). `done: true` issues get transitioned to Done.
// ---------------------------------------------------------------------------
export const PAY_ISSUES = [
  { id: 'pay-setup', type: 'Task', summary: 'Bootstrap payments-gateway service', done: true, assignee: 'u1' },
  { id: 'pay-processor-client', type: 'Task', summary: 'Card processor HTTP client with timeouts', done: true, assignee: 'u3' },
  { id: 'pay-capture', type: 'Story', summary: 'Capture authorized payments', done: true, assignee: 'u3' },
  { id: 'pay-ledger', type: 'Story', summary: 'Double-entry ledger records for captures', done: true, assignee: 'u1' },
  { id: 'pay-refunds', type: 'Story', summary: 'Partial and full refunds API', done: true, assignee: 'u3' },
  { id: 'pay-jpy-rounding', type: 'Bug', summary: 'JPY amounts rounded to 2 decimals in ledger', done: true, assignee: 'u2' },
  { id: 'pay-webhooks', type: 'Story', summary: 'Merchant webhooks for payment events', done: true, assignee: 'u2' },
  { id: 'pay-webhook-sig', type: 'Task', summary: 'Sign webhook payloads with HMAC-SHA256', done: true, assignee: 'u2' },
  { id: 'pay-retry-capture', type: 'Story', summary: 'Retry capture once when the processor times out', done: true, assignee: 'u3',
    body: () => doc(p('Processor p99 latency spikes cause ~0.4% of captures to time out. Retry once so merchants are not left with authorized-but-uncaptured payments.')) },
  { id: 'pay-logging', type: 'Task', summary: 'Structured logging for ledger and capture paths', done: true, assignee: 'u1' },
  { id: 'pay-node22', type: 'Task', summary: 'Upgrade runtime to Node 22', done: true, assignee: 'u1' },
  { id: 'pay-capture-backoff', type: 'Bug', summary: 'Add 200 ms backoff before capture retry', done: true, assignee: 'u2',
    body: (c) => doc(
      p(`Follow-up from [${c.key('ops-double-capture')}](${c.browse('ops-double-capture')}).`),
      p('The processor keeps a timed-out capture in flight for up to ~150 ms before its de-duplication window sees it. Our immediate retry landed inside that gap and produced a second capture.'),
      p('Fix: wait 200 ms before the retry. Do not remove until idempotency keys ship.'),
      code('await sleep(200);'),
    ) },
  { id: 'pay-metrics', type: 'Task', summary: 'Capture latency and retry metrics', done: true, assignee: 'u3' },
  { id: 'pay-rate-limit', type: 'Story', summary: 'Rate limit merchant API per key', done: true, assignee: 'u3' },
  { id: 'pay-capture-refactor', type: 'Task', summary: 'Extract captureWithRetry helper', done: true, assignee: 'u3' },
  { id: 'pay-webhook-retries', type: 'Story', summary: 'Retry failed webhook deliveries', done: true, assignee: 'u2' },
  { id: 'pay-webhook-jitter', type: 'Bug', summary: 'Add jitter to webhook retry schedule', done: true, assignee: 'u2',
    body: (c) => doc(p(`Follow-up from [${c.key('ops-webhook-storm')}](${c.browse('ops-webhook-storm')}). Retries for all merchants fired on the same second after a shared endpoint recovered.`)) },
  { id: 'pay-idempotency', type: 'Story', summary: 'Idempotency keys for processor capture requests', done: false, assignee: 'u1',
    body: () => doc(p('Send an idempotency key with every capture so the processor de-duplicates retries itself. Once shipped, the 200 ms capture backoff can be removed.')) },
  { id: 'pay-3ds', type: 'Story', summary: '3-D Secure 2 challenge flow', done: false, assignee: 'u3' },
  { id: 'pay-settlement-report', type: 'Story', summary: 'Daily settlement reconciliation report', done: false, assignee: 'u1' },
  { id: 'pay-dispute-webhooks', type: 'Task', summary: 'Emit webhooks for chargeback disputes', done: false, assignee: 'u2' },
  { id: 'pay-flaky-test', type: 'Bug', summary: 'Flaky capture retry test on CI', done: true, assignee: 'u3' },
  { id: 'pay-docs', type: 'Task', summary: 'Document capture and refund flows in README', done: true, assignee: 'u1' },
  { id: 'pay-currency-table', type: 'Task', summary: 'ISO 4217 minor unit table', done: true, assignee: 'u2' },
];

// ---------------------------------------------------------------------------
// JSM incidents (project OPS). Left open by default so closing them live fires
// the WhyLine Archivist trigger. `--close-incidents` resolves them.
// ---------------------------------------------------------------------------
export const INCIDENTS = [
  {
    id: 'ops-double-capture',
    priority: 'P1',
    summary: 'P1: Double card captures after processor timeout',
    assignee: 'u2',
    links: ['pay-retry-capture', 'pay-capture-backoff', 'pay-idempotency'],
    body: (c) => doc(
      h(3, 'Impact'),
      ul([
        'Duration: 3 hours (2026-09-14 13:05 to 16:05 UTC)',
        '1,312 customers charged twice for the same order',
        'Cost: $40,000 (refunds processing, processor fees, goodwill credits)',
      ]),
      h(3, 'Summary'),
      p('A processor latency spike caused capture timeouts. The capture retry added in ' +
        `[${c.key('pay-retry-capture')}](${c.browse('pay-retry-capture')}) fired immediately, while the first capture was still in flight at the processor. Both succeeded.`),
      h(3, 'Resolution'),
      p(`Hotfix [${c.key('pay-capture-backoff')}](${c.browse('pay-capture-backoff')}): wait 200 ms before retrying. Long-term fix: [${c.key('pay-idempotency')}](${c.browse('pay-idempotency')}).`),
      p(`Postmortem: [${c.pageTitle('pm-double-capture')}](${c.pageUrl('pm-double-capture')})`),
    ),
  },
  {
    id: 'ops-webhook-storm',
    priority: 'P2',
    summary: 'P2: Webhook retry storm after merchant endpoint outage',
    assignee: 'u2',
    links: ['pay-webhook-retries', 'pay-webhook-jitter'],
    body: (c) => doc(
      h(3, 'Impact'),
      ul([
        'Duration: 40 minutes (2026-11-09 08:10 to 08:50 UTC)',
        'A large merchant endpoint recovered and received 48,000 retried webhooks within 2 seconds, then failed again',
        'Webhook delivery delayed for all merchants for 40 minutes',
      ]),
      h(3, 'Resolution'),
      p(`Added random jitter to the retry schedule in [${c.key('pay-webhook-jitter')}](${c.browse('pay-webhook-jitter')}).`),
    ),
  },
];

// ---------------------------------------------------------------------------
// Confluence pages (storage format). Linked from incidents via Jira remote links.
// ---------------------------------------------------------------------------
export const PAGES = [
  {
    id: 'pm-double-capture',
    title: 'Postmortem: double card captures after processor timeout',
    remoteLinkFrom: ['ops-double-capture', 'pay-capture-backoff'],
    body: (c) => `
<p><strong>Incident:</strong> <a href="${c.browse('ops-double-capture')}">${c.key('ops-double-capture')}</a> &middot; Severity P1 &middot; 3 hours &middot; $40,000</p>
<h2>Timeline (UTC, 2026-09-14)</h2>
<ul>
<li>13:05 Processor p99 latency rises from 300 ms to 2.4 s. Capture timeouts begin.</li>
<li>13:22 First customer reports a double charge.</li>
<li>14:10 On-call links double charges to the capture retry path.</li>
<li>15:30 Hotfix deployed: 200 ms backoff before retry (<a href="${c.browse('pay-capture-backoff')}">${c.key('pay-capture-backoff')}</a>).</li>
<li>16:05 No new double captures for 30 minutes. Incident resolved.</li>
</ul>
<h2>Root cause</h2>
<p>When our client times out, the processor may still be finishing the first capture. Its de-duplication window only sees a request about 150 ms after it arrives. Our retry fired immediately, inside that gap, so both captures succeeded.</p>
<h2>Decision</h2>
<p><strong>Keep the 200 ms delay before the capture retry in <code>src/ledger/capture.ts</code>.</strong> It looks like a pointless sleep. It is not. Removing or shortening it re-opens this incident.</p>
<p>It can be removed only after idempotency keys ship (<a href="${c.browse('pay-idempotency')}">${c.key('pay-idempotency')}</a>). Any change needs approval from the payments tech lead.</p>
<h2>Action items</h2>
<ul>
<li><a href="${c.browse('pay-capture-backoff')}">${c.key('pay-capture-backoff')}</a> backoff before retry (done)</li>
<li><a href="${c.browse('pay-idempotency')}">${c.key('pay-idempotency')}</a> idempotency keys (open)</li>
<li>Alert on duplicate captures per payment id (done)</li>
</ul>`,
  },
  {
    id: 'adr-capture-retry',
    title: 'ADR-007: Capture retry policy',
    remoteLinkFrom: ['pay-retry-capture', 'pay-capture-backoff'],
    body: (c) => `
<p><strong>Status:</strong> Accepted (amended after <a href="${c.browse('ops-double-capture')}">${c.key('ops-double-capture')}</a>)</p>
<h2>Context</h2>
<p>About 0.4% of captures time out at the processor. Without a retry, merchants see authorized but uncaptured payments.</p>
<h2>Decision</h2>
<ul>
<li>Retry a timed-out capture exactly once.</li>
<li>Wait 200 ms before the retry (added after the double-capture incident; see the postmortem).</li>
<li>Replace the delay with processor idempotency keys when <a href="${c.browse('pay-idempotency')}">${c.key('pay-idempotency')}</a> ships.</li>
</ul>
<h2>Owners</h2>
<p>Payments tech lead approves changes to the retry path.</p>`,
  },
  {
    id: 'pm-webhook-storm',
    title: 'Postmortem: webhook retry storm',
    remoteLinkFrom: ['ops-webhook-storm'],
    body: (c) => `
<p><strong>Incident:</strong> <a href="${c.browse('ops-webhook-storm')}">${c.key('ops-webhook-storm')}</a> &middot; Severity P2 &middot; 40 minutes</p>
<h2>Root cause</h2>
<p>All pending retries for a merchant were scheduled for the same second. When the endpoint recovered, 48,000 deliveries arrived at once and knocked it over again.</p>
<h2>Fix</h2>
<p>Add up to 1 second of random jitter per retry in <code>src/webhooks/dispatch.ts</code> (<a href="${c.browse('pay-webhook-jitter')}">${c.key('pay-webhook-jitter')}</a>).</p>`,
  },
];
