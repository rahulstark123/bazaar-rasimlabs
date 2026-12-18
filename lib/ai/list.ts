import type { Answer } from "@/lib/ai/tasks";
import { MAX_QUANTITY, ONE, allowsDecimals, type Unit } from "@/lib/inventory/quantity";

export type ListGood = { variantId: string; name: string; unit: Unit; left: number };
export type ListResult = { lines: { variantId: string; quantity: number }[]; /** Asked for more than the shop has. */ short: string[]; missing: string[] };

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function sameName(good: ListGood, said: string, goods: ListGood[]) {
  const name = plain(said);
  if (!name) return false;
  if (plain(good.name) === name) return true;
  const alike = goods.filter((item) => plain(item.name).startsWith(name));
  return alike.length === 1 && alike[0] === good;
}

/** Turns the AI's answer into bill lines. Nothing it says is trusted: numbers are checked against the goods and the stock. */
export function readList({ lines }: Answer<"list">, goods: ListGood[]): ListResult {
  const wanted = new Map<ListGood, number>();
  const missing: string[] = [];
  for (const line of lines) {
    const good = goods[line.item - 1];
    // The name and the number must agree. A shortened name is fine when only this product starts with it. If not, the owner adds it by hand.
    if (!good || !sameName(good, line.product, goods) || !Number.isFinite(line.quantity) || line.quantity <= 0) {
      missing.push(line.asked);
      continue;
    }
    const exact = Math.round(line.quantity * ONE);
    const quantity = allowsDecimals(good.unit) ? exact : Math.ceil(exact / ONE) * ONE;
    if (quantity > 0 && quantity <= MAX_QUANTITY) wanted.set(good, (wanted.get(good) ?? 0) + quantity);
  }
  const result: ListResult = { lines: [], short: [], missing: missing.map((words) => words.trim().slice(0, 60)).filter(Boolean).slice(0, 20) };
  for (const [{ variantId, name, left }, quantity] of wanted) {
    if (quantity > left) result.short.push(name);
    if (left > 0) result.lines.push({ variantId, quantity: Math.min(quantity, left) });
  }
  return result;
}
