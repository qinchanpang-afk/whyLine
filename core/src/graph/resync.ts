import type { ScarRecord } from '../scars/types';
import type { ScarService } from '../scars/service';

const MAX_PER_RUN = 50;

/** Pushes active scars whose graph sync is pending or failed. Returns how many synced and how many are left. */
export async function resyncScars(
  scars: Pick<ScarService, 'listUnsynced' | 'update'>,
  push: (s: ScarRecord) => Promise<ScarRecord['graph']>,
) {
  const todo = (await scars.listUnsynced()).filter((s) => s.status === 'active');
  let synced = 0;
  for (const s of todo.slice(0, MAX_PER_RUN)) {
    const graph = await push(s);
    await scars.update({ ...s, graph });
    if (graph.syncState === 'synced') synced++;
  }
  return { synced, remaining: todo.length - synced };
}
