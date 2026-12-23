import { DurableObject } from "cloudflare:workers";

/** Counts typed searches for one day, over all of Cloudflare, so that the bill has a ceiling. */
export class DailyLimit extends DurableObject {
  async take(most: number): Promise<boolean> {
    const used = (await this.ctx.storage.get<number>("used")) ?? 0;
    if (used >= most) return false;
    await this.ctx.storage.put("used", used + 1);
    // The count is of no use once the day is over.
    if (!used) await this.ctx.storage.setAlarm(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return true;
  }
  override async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
