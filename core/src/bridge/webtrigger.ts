// Read-only bridge for whyline-bitbucket (a separate Forge app: Forge forbids site and
// workspace scopes in one app, and apps cannot share storage). Web trigger URLs are not
// authenticated by Forge, so every call must carry the per-installation bearer secret.
import type { WebTriggerRequest, WebTriggerResponse } from '@forge/api';
import { scarView } from '../scars/view';
import { scarService } from '../wiring';
import { getBridgeSecret, safeEqual } from './secret';

const MAX_CONTENT = 2_000_000;

const json = (statusCode: number, body: unknown): WebTriggerResponse => ({
  statusCode,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify(body),
});

const header = (req: WebTriggerRequest, name: string) =>
  Object.entries(req.headers ?? {}).find(([k]) => k.toLowerCase() === name)?.[1]?.[0];

export async function bridge(req: WebTriggerRequest): Promise<WebTriggerResponse> {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const secret = await getBridgeSecret();
  if (!secret) return json(503, { error: 'Bridge not set up. A Jira admin opens Apps > WhyLine to create the secret.' });
  const auth = header(req, 'authorization') ?? '';
  if (!safeEqual(auth, `Bearer ${secret}`)) return json(401, { error: 'Bad bridge secret' });

  let body: any;
  try { body = JSON.parse(req.body ?? ''); } catch { return json(400, { error: 'Body must be JSON' }); }
  if (body?.op === 'ping') return json(200, { ok: true });
  if (body?.op !== 'scarsForFile') return json(400, { error: 'Unknown op' });

  const m = typeof body.repo === 'string' ? /^([\w.-]+)\/([\w.-]+)$/.exec(body.repo) : null;
  const path = typeof body.path === 'string' ? body.path.replace(/^\/+/, '') : '';
  if (!m || !path || typeof body.content !== 'string' || body.content.length > MAX_CONTENT) {
    return json(400, { error: 'Need repo "workspace/slug", path and content (max 2 MB)' });
  }
  const hits = await scarService().listForFile({ workspace: m[1], slug: m[2] }, path, body.content);
  return json(200, { ok: true, scars: hits.map((h) => scarView(h.scar, h)) });
}
