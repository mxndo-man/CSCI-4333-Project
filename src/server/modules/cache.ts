import "server-only";

type CacheEntry<T> = { value: T; expiresAt: number };

//cache across module instances only within the lifetime of this server process.
const globalForCache = globalThis as unknown as {
  chronosCache?: Map<string, CacheEntry<unknown>>;
};

const cacheStore = globalForCache.chronosCache ?? new Map<string, CacheEntry<unknown>>();
globalForCache.chronosCache = cacheStore;

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const existing = cacheStore.get(key) as CacheEntry<T> | undefined;
  //keep reference-data queries fast without making catalogue edits permanently stale.
  if (existing && existing.expiresAt > now) return existing.value;

  const value = await loader();
  cacheStore.set(key, { value, expiresAt: now + ttlMs });
  return value;
}
