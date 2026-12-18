import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const on = import.meta.env.MODE === "db";

describe.skipIf(!on)("AI help each day", () => {
  let uses: typeof import("@/lib/server/ai-uses");
  let db: (typeof import("@/lib/server/db"))["db"];
  let wid = 0;

  beforeAll(async () => {
    config({ path: ".env.local", quiet: true });
    uses = await import("@/lib/server/ai-uses");
    ({ db } = await import("@/lib/server/db"));
    ({ wid } = await db.workspace.create({ data: { name: "Test AI" } }));
  });
  afterAll(async () => {
    await db.workspace.deleteMany({ where: { wid } });
    await db.$disconnect();
  });

  it("is not in the Free plan", async () => {
    expect(await uses.takeAiUse(wid)).toEqual({ ok: false, why: "plan" });
  });

  it("stops at the plan's number, also when many come at once, and starts again the next day", async () => {
    await db.workspace.update({ where: { wid }, data: { plan: "pro", planStores: 1, planUntil: new Date(Date.now() + 5 * 86_400_000) } });
    const now = Date.now();
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now); // a new business uses India's time
    const answers = await Promise.all(Array.from({ length: 25 }, () => uses.takeAiUse(wid, now)));
    expect(answers.filter((answer) => answer.ok)).toHaveLength(20);
    expect(answers.at(-1)).toEqual({ ok: false, why: "used" });
    await uses.giveAiUseBack(wid, today);
    expect((await uses.takeAiUse(wid, now)).ok).toBe(true);
    expect((await uses.takeAiUse(wid, now)).ok).toBe(false);
    expect((await uses.takeAiUse(wid, now + 86_400_000)).ok).toBe(true);
  });
});
