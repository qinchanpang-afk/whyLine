import { kvs } from '@forge/kvs';
import type { ScarEntity, ScarRecord } from './types';
import { toEntity, UNSYNCED, type ScarRepository } from './repository';

const MAX_PAGES = 20; // 20 x 100 rows; a single file never has that many scars

/** Forge KVS custom-entity implementation. Entity + indexes are declared in manifest.yml. */
export class KvsScarRepository implements ScarRepository {
  private readonly scars = kvs.entity<ScarEntity>('scar');

  async put(record: ScarRecord, fileKey: string) {
    await this.scars.set(record.id, toEntity(record, fileKey));
  }

  async get(id: string) {
    return (await this.scars.get(id))?.record;
  }

  listByFile(fileKey: string) {
    return this.collect('by-file', [fileKey]);
  }

  listByIncident(incidentKey: string) {
    return this.collect('by-incident', [incidentKey]);
  }

  async listUnsynced() {
    return (await Promise.all(UNSYNCED.map((state) => this.collect('by-sync', [state])))).flat();
  }

  private async collect(index: string, partition: unknown[]): Promise<ScarRecord[]> {
    const out: ScarRecord[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      let q = this.scars.query().index(index, { partition }).limit(100);
      if (cursor) q = q.cursor(cursor);
      const res = await q.getMany();
      out.push(...res.results.map((r) => r.value.record));
      cursor = res.nextCursor;
      if (!cursor) break;
    }
    return out;
  }
}
