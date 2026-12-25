import { beforeEach, describe, expect, it, vi } from "vitest";
import { DailyLimit } from "./DailyLimit.ts";
import { visitorOf } from "./visitor.ts";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    ctx: unknown;
    constructor(ctx: unknown) {
      this.ctx = ctx;
    }
  },
}));

let kept: Map<string, unknown>;
let limit: DailyLimit;
const setAlarm = vi.fn();
beforeEach(() => {
  kept = new Map();
  setAlarm.mockClear();
  const storage = {
    get: async (key: string | string[]) => (Array.isArray(key) ? new Map(key.filter((k) => kept.has(k)).map((k) => [k, kept.get(k)])) : kept.get(key)),
    put: async (key: string | Record<string, unknown>, value?: unknown) => {
      for (const [k, v] of typeof key === "string" ? [[key, value] as const] : Object.entries(key)) kept.set(k, v);
    },
    setAlarm,
    deleteAll: async () => kept.clear(),
  };
  limit = new DailyLimit({ storage } as unknown as DurableObjectState, {} as never);
});

describe("the daily limits", () => {
  it("stops a visitor at their own limit, and takes nothing more from the others", async () => {
    const most = { each: 2, all: 3 };
    expect(await limit.take("1.2.3.4", most)).toBeNull();
    expect(await limit.take("1.2.3.4", most)).toBeNull();
    for (let i = 0; i < 5; i++) expect(await limit.take("1.2.3.4", most)).toBe("visitor_limit");
    expect(await limit.take("5.6.7.8", most)).toBeNull();
    expect(await limit.take("5.6.7.8", most)).toBe("daily_limit");
    expect(kept.get("used")).toBe(3);
  });
  it("keeps no address, and deletes everything later", async () => {
    await limit.take("1.2.3.4", { each: 2, all: 3 });
    await limit.take("1.2.3.4", { each: 2, all: 3 });
    expect([...kept.keys()].join()).not.toContain("1.2.3.4");
    expect(kept.size).toBe(3);
    expect(setAlarm).toHaveBeenCalledTimes(1);
    await limit.alarm();
    expect(kept.size).toBe(0);
  });
});

describe("who a request counts for", () => {
  it.each([
    [null, "local"],
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["2001:0DB8:0001:0002::9", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["2001:db8:0:0:ffff::", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
  ])("%s counts as %s", (ip, visitor) => expect(visitorOf(ip)).toBe(visitor));
});
