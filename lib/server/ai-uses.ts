import "server-only";
import { DEFAULT_ZONE, isTimeZone } from "@/lib/inventory/time";
import { PLANS, currentPlan, type PlanId } from "@/lib/plans";
import { db } from "@/lib/server/db";

export type Use = { ok: true; day: string } | { ok: false; why: "plan" | "used" };

/** Counts one AI answer for today, in the business's time zone. Two phones at the same moment still cannot go past the limit. */
export async function takeAiUse(wid: number, now = Date.now()): Promise<Use> {
  const found = await db.workspace.findUniqueOrThrow({ where: { wid }, select: { plan: true, planStores: true, planUntil: true, timeZone: true } });
  const { plan } = currentPlan({ plan: found.plan as PlanId, planStores: found.planStores, planUntil: found.planUntil?.toISOString() ?? null }, now);
  const most = PLANS[plan].aiPerDay;
  if (most === 0) return { ok: false, why: "plan" };
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: isTimeZone(found.timeZone) ? found.timeZone : DEFAULT_ZONE }).format(now);
  const taken = await db.$executeRawUnsafe(
    `update "workspaces" set "aiUses" = case when "aiDay" = $2 then "aiUses" + 1 else 1 end, "aiDay" = $2 where "wid" = $1::int and ("aiDay" <> $2 or "aiUses" < $3::int)`,
    wid,
    day,
    most,
  );
  return taken ? { ok: true, day } : { ok: false, why: "used" };
}

/** An answer that did not come is not counted. */
export const giveAiUseBack = (wid: number, day: string) => db.$executeRawUnsafe(`update "workspaces" set "aiUses" = greatest("aiUses" - 1, 0) where "wid" = $1::int and "aiDay" = $2`, wid, day);
