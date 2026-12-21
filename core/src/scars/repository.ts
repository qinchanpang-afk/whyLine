import type { ScarEntity, ScarRecord } from './types';

/** Storage port so services can be tested without Forge. */
export interface ScarRepository {
  put(record: ScarRecord, fileKey: string): Promise<void>;
  get(id: string): Promise<ScarRecord | undefined>;
  listByFile(fileKey: string): Promise<ScarRecord[]>;
  listByIncident(incidentKey: string): Promise<ScarRecord[]>;
  /** Scars whose last graph push did not succeed (pending, failed or rejected). */
  listUnsynced(): Promise<ScarRecord[]>;
}

export const UNSYNCED = ['pending', 'failed', 'rejected'] as const;

export function toEntity(record: ScarRecord, fileKey: string): ScarEntity {
  return {
    fileKey,
    startLine: record.anchor.startLine,
    endLine: record.anchor.endLine,
    incidentKey: record.injury.incidentKey,
    status: record.status,
    syncState: record.graph.syncState,
    // Custom Entity "integer" is 32-bit: store Unix seconds, not milliseconds.
    updatedAtEpoch: Math.floor(Date.parse(record.updatedAt) / 1000),
    record,
  };
}

/** In-memory implementation for tests and local scripts. */
export class MemoryScarRepository implements ScarRepository {
  private rows = new Map<string, ScarEntity>();

  async put(record: ScarRecord, fileKey: string) {
    this.rows.set(record.id, toEntity(record, fileKey));
  }
  async get(id: string) {
    return this.rows.get(id)?.record;
  }
  async listByFile(fileKey: string) {
    return [...this.rows.values()].filter((r) => r.fileKey === fileKey)
      .sort((a, b) => a.startLine - b.startLine).map((r) => r.record);
  }
  async listByIncident(incidentKey: string) {
    return [...this.rows.values()].filter((r) => r.incidentKey === incidentKey).map((r) => r.record);
  }
  async listUnsynced() {
    return [...this.rows.values()].filter((r) => (UNSYNCED as readonly string[]).includes(r.syncState)).map((r) => r.record);
  }
}
