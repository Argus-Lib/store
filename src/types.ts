/**
 * Argus shared persistence abstraction.
 *
 * Every defense project (rate-limit, waf, captcha, bot-detection, audit-log…)
 * needs *some* storage. We never hard-wire a backend: projects depend on these
 * interfaces and ship Memory + Redis implementations, plus a factory that picks
 * by config. Users can supply their own by implementing the interface.
 */

/** Basic byte/string key-value store with TTL. */
export interface KeyValueStore {
  /** Read a value (string), or null if absent/expired. */
  get(key: string): Promise<string | null>;
  /** Write a value with an optional TTL (seconds). */
  set(key: string, value: string, ttlSec?: number): Promise<void>;
  /** Delete a key. Returns true if it existed. */
  del(key: string): Promise<boolean>;
  /** True if the key exists (and is not expired). */
  has(key: string): Promise<boolean>;
  /** Atomically increment an integer; sets TTL on first create. Returns new value. */
  incrBy(key: string, delta: number, ttlSec?: number): Promise<number>;
  /** Set only if absent; returns true if set. */
  setNx(key: string, value: string, ttlSec?: number): Promise<boolean>;
  /** Get remaining TTL in ms, or -1 if no TTL, -2 if missing. */
  ttlMs(key: string): Promise<number>;
  /** Close underlying connections. */
  close(): Promise<void>;
}

/** A transport/version identifier, so projects can name/stamp keys. */
export type StoreBackend = "memory" | "redis" | (string & {});

export interface StoreInfo {
  backend: StoreBackend;
  /** True when state is shared across processes/instances. */
  distributed: boolean;
}

export interface StoreFactoryOptions {
  /** "memory" (default), "redis", or a custom backend registered via `createStore`. */
  backend?: StoreBackend;
  /** Redis URL (required for backend "redis"). */
  redisUrl?: string;
  /** Key namespace prefix (default "argus:"). */
  prefix?: string;
  /** Pass a ready-made store to bypass the factory entirely. */
  store?: KeyValueStore;
}
