import { MemoryStore } from "./stores/memory.js";
import { RedisStore } from "./stores/redis.js";
import type { KeyValueStore, StoreBackend, StoreFactoryOptions, StoreInfo } from "./types.js";

/** Custom backend factories registered at runtime (e.g. Postgres, DynamoDB). */
type BackendFactory = (opts: StoreFactoryOptions) => Promise<KeyValueStore>;
const registry = new Map<StoreBackend, BackendFactory>();

/**
 * Register a custom storage backend so config `{ backend: "postgres" }` works.
 *
 * ```ts
 * registerBackend("postgres", async (opts) => new PgStore(opts.pgUrl));
 * ```
 */
export function registerBackend(name: StoreBackend, factory: BackendFactory): void {
  registry.set(name, factory);
}

export function knownBackends(): StoreBackend[] {
  return ["memory", "redis", ...registry.keys()];
}

/**
 * Build a store from configuration. **Storage is always configurable**:
 *   - `{ store }` — use a ready instance (highest priority)
 *   - `{ backend: "redis", redisUrl }`
 *   - `{ backend: "memory" }` (default)
 *   - `{ backend: "<custom>" }` — a backend registered via `registerBackend`
 *
 * Returns the store plus info about whether it is distributed.
 */
export async function createStore(
  options: StoreFactoryOptions = {},
): Promise<{ store: KeyValueStore; info: StoreInfo }> {
  if (options.store) {
    return {
      store: options.store,
      info: { backend: options.backend ?? "custom", distributed: options.backend === "redis" },
    };
  }

  const backend = options.backend ?? (options.redisUrl ? "redis" : "memory");

  if (backend === "redis") {
    if (!options.redisUrl) throw new Error("backend 'redis' requires redisUrl");
    const store = await RedisStore.create(options.redisUrl, options.prefix ?? "argus:");
    return { store, info: { backend: "redis", distributed: true } };
  }

  if (backend === "memory") {
    return { store: new MemoryStore(), info: { backend: "memory", distributed: false } };
  }

  const factory = registry.get(backend);
  if (!factory) {
    throw new Error(`unknown store backend '${backend}'. Known: ${knownBackends().join(", ")}`);
  }
  const store = await factory(options);
  return { store, info: { backend, distributed: true } };
}
