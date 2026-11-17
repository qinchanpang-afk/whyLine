export class HttpError extends Error {
  constructor(service, method, path, status, body) {
    const detail = typeof body === 'string' ? body.slice(0, 500) : JSON.stringify(body)?.slice(0, 500);
    super(`${service} ${method} ${path} -> ${status}: ${detail}`);
    this.status = status;
    this.body = body;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Minimal JSON client with Basic auth and 429/5xx retry.
 * Never logs credentials.
 */
export function createClient({ service, baseUrl, email, token }) {
  const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');

  async function request(method, path, body, { allow = [] } = {}) {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(baseUrl + path, {
        method,
        headers: {
          Authorization: auth,
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        const retryAfter = Number(res.headers.get('retry-after'));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
        continue;
      }
      const text = await res.text();
      let data = null;
      if (text) {
        try { data = JSON.parse(text); } catch { data = text; }
      }
      if (!res.ok && !allow.includes(res.status)) throw new HttpError(service, method, path, res.status, data);
      return { status: res.status, data };
    }
  }

  return {
    get: (p, o) => request('GET', p, undefined, o),
    post: (p, b, o) => request('POST', p, b, o),
    put: (p, b, o) => request('PUT', p, b, o),
    del: (p, o) => request('DELETE', p, undefined, o),
  };
}

export const q = (params) =>
  '?' + Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
