class InMemoryCache {
  constructor() {
    this._store = new Map();
    this._defaultTTL = 5 * 60 * 1000; // 5 minutes fallback
  }
  get ttl() {
    // Read lazily so env is definitely loaded by the time this is called
    return parseInt(process.env.CACHE_TTL, 10) || this._defaultTTL;
  }
  set(key, value, ttl) {
    const t = ttl || this.ttl;
    this._store.set(key, { value, createdAt: Date.now(), expiresAt: Date.now() + t });
  }
  get(key) {
    const e = this._store.get(key);
    if (!e) return null;
    if (Date.now() > e.expiresAt) { this._store.delete(key); return null; }
    return { value: e.value, ageMs: Date.now() - e.createdAt, ttlRemainingMs: e.expiresAt - Date.now() };
  }
  invalidate(key)  { this._store.delete(key); }
  flush()          { this._store.clear(); }
  stats() {
    const now = Date.now(); let valid = 0, expired = 0;
    for (const [, e] of this._store) now > e.expiresAt ? expired++ : valid++;
    return { total: this._store.size, valid, expired };
  }
}
export const cache = new InMemoryCache();
