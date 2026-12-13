import type { KeyValueStore } from "../types.js";

interface Entry {
  value: string;
  /** Expiry (epoch ms) or 0 for no expiry. */
  exp: number;
}

/** In-memory key-value store. Single-process only. Default backend. */
export class MemoryStore implements KeyValueStore {
  private data = new Map<string, Entry>();

  private live(entry: Entry | undefined): entry is Entry {
    return entry !== undefined && (entry.exp === 0 || entry.exp > Date.now());
  }

  async get(key: string): Promise<string | null> {
    const e = this.data.get(key);
    if (!this.live(e)) {
      if (e) this.data.delete(key);
      return null;
    }
    return e.value;
  }

  async set(key: string, value: string, ttlSec?: number): Promise<void> {
    this.data.set(key, { value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
  }

  async del(key: string): Promise<boolean> {
    return this.data.delete(key);
  }

  async has(key: string): Promise<boolean> {
    return this.live(this.data.get(key));
  }

  async incrBy(key: string, delta: number, ttlSec?: number): Promise<number> {
    const e = this.data.get(key);
    if (!this.live(e)) {
      const next = delta;
      this.data.set(key, { value: String(next), exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
      return next;
    }
    const next = Number(e.value) + delta;
    e.value = String(next);
    // keep existing TTL
    return next;
  }

  async setNx(key: string, value: string, ttlSec?: number): Promise<boolean> {
    if (this.live(this.data.get(key))) return false;
    this.data.set(key, { value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
    return true;
  }

  async ttlMs(key: string): Promise<number> {
    const e = this.data.get(key);
    if (!this.live(e)) return -2;
    return e.exp === 0 ? -1 : Math.max(0, e.exp - Date.now());
  }

  async close(): Promise<void> {
    this.data.clear();
  }

  /** Housekeeping for long-lived processes. */
  sweep(): void {
    const now = Date.now();
    for (const [k, e] of this.data) if (e.exp !== 0 && e.exp <= now) this.data.delete(k);
  }
}
