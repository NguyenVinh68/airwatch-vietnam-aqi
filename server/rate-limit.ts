/**
 * Small in-memory sliding-window limiter. It is per process: enough for a local server or a
 * single warm serverless instance, not a shared limit across many instances.
 */
export function createRateLimiter(options: { limit: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, number[]>();
  const maxKeys = options.maxKeys ?? 5000;

  function prune(now: number) {
    for (const [key, times] of hits) {
      const recent = times.filter(time => now - time < options.windowMs);
      if (recent.length) hits.set(key, recent);
      else hits.delete(key);
    }
  }

  return {
    /** Records one request for `key`; returns false when the key is over its limit. */
    allow(key: string, now = Date.now()): boolean {
      if (hits.size > maxKeys) prune(now);
      const recent = (hits.get(key) ?? []).filter(time => now - time < options.windowMs);
      if (recent.length >= options.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    reset() {
      hits.clear();
    },
  };
}
