import type { KeyValueStore } from "../types.js";

// biome-ignore lint/suspicious/noExplicitAny: ioredis is an optional dependency
type Redis = any;

/**
 * Redis-backed key-value store for distributed deployments. `ioredis` is an
 * optional dependency, loaded dynamically. All keys are namespaced by `prefix`.
 */
export class RedisStore implements KeyValueStore {
  private constructor(
    private client: Redis,
    private prefix: string,
  ) {}

  static async create(redisUrl: string, prefix = "argus:"): Promise<RedisStore> {
    let Ctor: new (url: string, opts?: Record<string, unknown>) => unknown;
    try {
      const mod = (await import("ioredis")) as unknown as {
        default: new (url: string, opts?: Record<string, unknown>) => unknown;
      };
      Ctor = mod.default;
    } catch {
      throw new Error("RedisStore requires the optional dependency `ioredis`");
    }
    const client = new Ctor(redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false });
    return new RedisStore(client, prefix);
  }

  private k(key: string): string {
    return this.prefix + key;
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(this.k(key));
  }

  async set(key: string, value: string, ttlSec?: number): Promise<void> {
    if (ttlSec) await this.client.set(this.k(key), value, "EX", ttlSec);
    else await this.client.set(this.k(key), value);
  }

  async del(key: string): Promise<boolean> {
    return (await this.client.del(this.k(key))) > 0;
  }

  async has(key: string): Promise<boolean> {
    return (await this.client.exists(this.k(key))) === 1;
  }

  async incrBy(key: string, delta: number, ttlSec?: number): Promise<number> {
    const k = this.k(key);
    const v = (await this.client.incrby(k, delta)) as number;
    if (ttlSec) await this.client.expire(k, ttlSec, "NX");
    return v;
  }

  async setNx(key: string, value: string, ttlSec?: number): Promise<boolean> {
    const args: unknown[] = [this.k(key), value];
    if (ttlSec) args.push("EX", ttlSec);
    args.push("NX");
    const set = await this.client.set(...args);
    return set === "OK";
  }

  async ttlMs(key: string): Promise<number> {
    return this.client.pttl(this.k(key));
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}
