/** Cliffhanger hooks for share cards: one JSON file per module, `{ lessonId: hook }`, loaded only when a share needs one. */
type HookFile = Record<string, string>;

const files = import.meta.glob<HookFile>('../data/hooks/*.json', { import: 'default' });
const pending = new Map<string, Promise<HookFile>>();

export function loadHooks(moduleId: string): Promise<HookFile> {
  const cached = pending.get(moduleId);
  if (cached) return cached;
  const importer = files[`../data/hooks/${moduleId}.json`];
  const promise = importer ? importer() : Promise.resolve({});
  pending.set(moduleId, promise);
  promise.catch(() => pending.delete(moduleId));
  return promise;
}

/** The lesson's reviewed hook, or null when it has none (the card then shares the full quote). */
export async function hookFor(moduleId: string, lessonId: string): Promise<string | null> {
  return (await loadHooks(moduleId).catch(() => ({}) as HookFile))[lessonId] ?? null;
}
