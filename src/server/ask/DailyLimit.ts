import { DurableObject } from "cloudflare:workers";
import type { AskErrorCode } from "~/features/assistant/protocol.ts";

/** Counts typed searches for one day, over all of Cloudflare, so that the bill has a ceiling and no visitor can use up everyone's. */
export class DailyLimit extends DurableObject {
  /** Counts one search, or says which limit is reached. Then nothing is counted, so a visitor who keeps trying takes nothing from the others. */
  async take(visitor: string, most: { each: number; all: number }): Promise<Extract<AskErrorCode, "visitor_limit" | "daily_limit"> | null> {
    const { storage } = this.ctx;
    // Before the counts are read: other requests may run during this, but not between reading a count and writing it.
    const mine = `visitor:${await this.disguise(visitor)}`;
    const counts = await storage.get<number>(["used", mine]);
    const used = counts.get("used") ?? 0;
    const usedByMe = counts.get(mine) ?? 0;
    if (usedByMe >= most.each) return "visitor_limit";
    if (used >= most.all) return "daily_limit";
    await storage.put({ used: used + 1, [mine]: usedByMe + 1 });
    // The counts are of no use once the day is over.
    if (!used) await storage.setAlarm(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return null;
  }

  /** IP addresses are not kept, only a hash made with a random key, which is new each day and deleted with the counts. */
  private async disguise(visitor: string): Promise<string> {
    let secret = await this.ctx.storage.get<Uint8Array<ArrayBuffer>>("secret");
    if (!secret) {
      secret = crypto.getRandomValues(new Uint8Array(32));
      await this.ctx.storage.put("secret", secret);
    }
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hash = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(visitor)));
    return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  override async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
