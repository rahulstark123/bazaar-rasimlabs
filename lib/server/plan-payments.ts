import "server-only";
import { paidUntil, quote, type PlanId } from "@/lib/plans";
import { db } from "@/lib/server/db";
import { capture, getPayment, isSigned, makeOrder, paymentsOf, publicKey, type Payment } from "@/lib/server/razorpay";

/** Plans are paid here. The amount is always worked out on the server, and a plan starts only after Razorpay says that the money came. */

export type Start = { ok: true; orderId: string; amount: number; keyId: string } | { ok: false; why: "early" | "paid" | "fewStores" | "off" };

const planFields = { plan: true, planStores: true, planUntil: true } as const;
const asPaid = (row: { plan: string; planStores: number; planUntil: Date | null }) => ({ plan: row.plan as PlanId, planStores: row.planStores, planUntil: row.planUntil?.toISOString() ?? null });

export async function startPayment(wid: number, by: string, plan: Exclude<PlanId, "free">, stores: number): Promise<Start> {
  const keyId = publicKey();
  if (!keyId) return { ok: false, why: "off" };
  const workspace = await db.workspace.findUniqueOrThrow({ where: { wid }, select: { ...planFields, _count: { select: { shops: true } } } });
  if (stores < workspace._count.shops) return { ok: false, why: "fewStores" };
  const price = quote(asPaid(workspace), plan, stores);
  if (!price.ok) return price;
  const { amount } = price;
  const { id: orderId } = await makeOrder(amount, { wid: String(wid), plan, stores: String(stores) });
  await db.planPayment.create({ data: { orderId, wid, plan, stores, amount, by } });
  return { ok: true, orderId, amount, keyId };
}

/** Starts the plan for a payment that Razorpay knows. Safe to call many times for the same one. */
async function settle(order: { orderId: string; amount: number }, found: Payment): Promise<boolean> {
  if (found.order_id !== order.orderId || found.amount !== order.amount || found.currency !== "INR") return false;
  const payment = found.status === "authorized" ? await capture(found) : found;
  if (payment.status !== "captured") return false;
  await db.$transaction(async (tx) => {
    const row = await tx.planPayment.findUniqueOrThrow({ where: { orderId: order.orderId } });
    // The same lock as every other change of this business, so two answers for one payment are handled one after the other.
    await tx.$queryRawUnsafe(`select 1 as "locked" from "workspaces" where "wid" = $1::int for update`, row.wid);
    const paidAt = new Date();
    const plan = row.plan as PlanId;
    const now = asPaid(await tx.workspace.findUniqueOrThrow({ where: { wid: row.wid }, select: planFields }));
    const until = new Date(paidUntil(now, plan, row.stores, row.amount, paidAt.getTime()));
    const { count } = await tx.planPayment.updateMany({ where: { orderId: row.orderId, paymentId: null }, data: { paymentId: payment.id, paidAt, until } });
    if (count) await tx.workspace.update({ where: { wid: row.wid }, data: { plan, planStores: row.stores, planUntil: until, version: { increment: 1 } } });
  });
  return true;
}

/** After Razorpay's window says "paid". */
export async function confirmPayment(wid: number, { orderId, paymentId, signature }: { orderId: string; paymentId: string; signature: string }): Promise<boolean> {
  const order = await db.planPayment.findFirst({ where: { orderId, wid } });
  if (!order || !isSigned(orderId, paymentId, signature)) return false;
  return settle(order, await getPayment(paymentId));
}

const LOOK_BACK_MS = 5 * 86_400_000;

/** Finds money that came after the owner closed the page. True when a plan started now. */
export async function findPayments(wid: number): Promise<boolean> {
  if (!publicKey()) return false;
  const open = await db.planPayment.findMany({ where: { wid, paymentId: null, createdAt: { gt: new Date(Date.now() - LOOK_BACK_MS) } }, orderBy: { createdAt: "desc" }, take: 5 });
  let started = false;
  for (const order of open.reverse()) {
    const good = (await paymentsOf(order.orderId)).find((payment) => payment.status === "captured" || payment.status === "authorized");
    if (good && (await settle(order, good))) started = true;
  }
  return started;
}
