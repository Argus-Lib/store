import { describe, expect, it } from "vitest";
import { MemoryStore } from "../src/stores/memory.js";
import { createStore } from "../src/factory.js";
import type { KeyValueStore } from "../src/types.js";

function contract(name: string, make: () => KeyValueStore) {
  describe(name, () => {
    it("get/set/del", async () => {
      const s = make();
      expect(await s.get("a")).toBeNull();
      await s.set("a", "1");
      expect(await s.get("a")).toBe("1");
      expect(await s.del("a")).toBe(true);
      expect(await s.get("a")).toBeNull();
    });
    it("has", async () => {
      const s = make();
      await s.set("b", "x");
      expect(await s.has("b")).toBe(true);
    });
    it("incrBy sets TTL on create", async () => {
      const s = make();
      expect(await s.incrBy("c", 1, 10)).toBe(1);
      expect(await s.incrBy("c", 2, 10)).toBe(3);
      expect(await s.ttlMs("c")).toBeGreaterThan(0);
    });
    it("setNx", async () => {
      const s = make();
      expect(await s.setNx("d", "1", 10)).toBe(true);
      expect(await s.setNx("d", "2", 10)).toBe(false);
      expect(await s.get("d")).toBe("1");
    });
  });
}

contract("MemoryStore", () => new MemoryStore());

describe("TTL", () => {
  it("expires keys", async () => {
    const s = new MemoryStore();
    await s.set("k", "v", -1);
    expect(await s.get("k")).toBeNull();
  });
});

describe("factory", () => {
  it("defaults to memory", async () => {
    const { store, info } = await createStore();
    expect(info.backend).toBe("memory");
    expect(info.distributed).toBe(false);
    await store.set("x", "1");
    expect(await store.get("x")).toBe("1");
  });
  it("uses a supplied store", async () => {
    const custom = new MemoryStore();
    const { store } = await createStore({ store: custom });
    expect(store).toBe(custom);
  });
  it("rejects unknown backend", async () => {
    await expect(createStore({ backend: "nope" })).rejects.toThrow(/unknown store backend/);
  });
});
