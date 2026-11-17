import { q } from './http.mjs';

export function confluenceSteps(wiki, cfg, log) {
  async function ensureSpace() {
    const { spaceKey: key, spaceName: name } = cfg.confluence;
    const found = await wiki.get('/wiki/api/v2/spaces' + q({ keys: key }));
    if (found.data.results?.length) {
      log(`  space ${key} exists`);
      return found.data.results[0].id;
    }
    // v2 create first, v1 as fallback for sites where v2 space creation is not enabled.
    const v2 = await wiki.post('/wiki/api/v2/spaces', { key, name }, { allow: [400, 403, 404, 405] });
    if (v2.status < 300) {
      log(`  created space ${key}`);
      return v2.data.id;
    }
    await wiki.post('/wiki/rest/api/space', { key, name });
    log(`  created space ${key} (v1 API)`);
    const again = await wiki.get('/wiki/api/v2/spaces' + q({ keys: key }));
    return again.data.results[0].id;
  }

  async function findPage(spaceId, title) {
    const { data } = await wiki.get('/wiki/api/v2/pages' + q({ 'space-id': spaceId, title, status: 'current' }));
    return data.results?.[0] ?? null;
  }

  /** Creates the page, or updates it if the stored body differs (keeps keys current). */
  async function ensurePage(spaceId, title, storage) {
    const existing = await findPage(spaceId, title);
    if (!existing) {
      const { data } = await wiki.post('/wiki/api/v2/pages', {
        spaceId, status: 'current', title, body: { representation: 'storage', value: storage },
      });
      log(`  created page: ${title}`);
      return { id: data.id, url: pageUrl(data) };
    }
    const { data: full } = await wiki.get(`/wiki/api/v2/pages/${existing.id}` + q({ 'body-format': 'storage' }));
    if ((full.body?.storage?.value ?? '').trim() !== storage.trim()) {
      await wiki.put(`/wiki/api/v2/pages/${existing.id}`, {
        id: existing.id, status: 'current', title,
        body: { representation: 'storage', value: storage },
        version: { number: full.version.number + 1, message: 'whyline seed update' },
      });
      log(`  updated page: ${title}`);
    } else {
      log(`  page exists: ${title}`);
    }
    return { id: existing.id, url: pageUrl(full) };
  }

  function pageUrl(page) {
    return page._links?.base && page._links?.webui
      ? page._links.base + page._links.webui
      : `${cfg.site}/wiki/pages/viewpage.action?pageId=${page.id}`;
  }

  async function deletePage(spaceId, title) {
    const page = await findPage(spaceId, title);
    if (page) await wiki.del(`/wiki/api/v2/pages/${page.id}`, { allow: [404] });
  }

  return { ensureSpace, ensurePage, findPage, deletePage };
}
