import api, { route } from '@forge/api';
import type { ConfluencePort } from './brief';

/** Confluence REST v2 as the current user. */
export class ForgeConfluence implements ConfluencePort {
  async pageStorage(pageId: string): Promise<string | null> {
    const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
    if (!res.ok) return null;
    return (await res.json()).body?.storage?.value ?? null;
  }
}
