import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** The few things we ask Razorpay for. The secret stays on this server. Amounts are whole paise, as in the rest of the app. */

const API = "https://api.razorpay.com/v1";
const WAIT_MS = 15_000;
const keyId = () => process.env.RAZORPAY_KEY_ID ?? "";
const secret = () => process.env.RAZORPAY_KEY_SECRET ?? "";

/** Null when plan payments are not set up, so the rest of the app still works. */
export const publicKey = () => (keyId() && secret() ? keyId() : null);

async function ask<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Basic ${Buffer.from(`${keyId()}:${secret()}`).toString("base64")}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!response.ok) throw new Error(`Razorpay answered ${response.status}`);
  return (await response.json()) as T;
}

export type Payment = { id: string; order_id: string | null; amount: number; currency: string; status: "created" | "authorized" | "captured" | "refunded" | "failed" };

export const makeOrder = (amount: number, notes: Record<string, string>) => ask<{ id: string }>("/orders", { amount, currency: "INR", notes });
export const paymentsOf = async (orderId: string) => (await ask<{ items: Payment[] }>(`/orders/${encodeURIComponent(orderId)}/payments`)).items;
export const getPayment = (paymentId: string) => ask<Payment>(`/payments/${encodeURIComponent(paymentId)}`);
/** Takes the money that the bank has already agreed to. */
export const capture = ({ id, amount, currency }: Payment) => ask<Payment>(`/payments/${encodeURIComponent(id)}/capture`, { amount, currency });

/** True when Razorpay itself wrote this answer, and nobody made it up in the browser. */
export function isSigned(orderId: string, paymentId: string, signature: string, key = secret()) {
  if (!key) return false;
  const right = createHmac("sha256", key).update(`${orderId}|${paymentId}`).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === right.length && timingSafeEqual(given, right);
}
