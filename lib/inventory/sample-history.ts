import type { Payment } from "@/lib/inventory/model";
import { addDays, daysAgoKey } from "@/lib/inventory/time";

/** Made-up older sales, so the analytics of the sample have something to show. The same every time. */
export const HISTORY_DAYS = 64;
/** The hand-written sales of the sample start after this. */
const LAST_DAY = 5;

export type PastSale = {
  at: string;
  shop: "main" | "station";
  payment: Payment;
  goods: [key: string, quantity: number][];
  /** Set when it came from the online shop: who ordered, and whether the shop took it. */
  online: { customer: number; rejected: string; wait: number } | null;
};

/** How often each product sells, and how much at a time. Pickle is left out: it is the sample's slow seller. */
const GOODS: [key: string, weight: number, amounts: number[]][] = [
  ["Basmati rice/", 9, [1, 2, 2.5, 5]],
  ["Toor dal/", 7, [0.5, 1, 1.25, 2]],
  ["Mustard oil, 1 L/", 7, [1, 1, 2]],
  ["Bath soap, pack of 4/", 5, [1, 1, 2]],
  ["Bread, 400 g/", 8, [1, 1, 2]],
  ["Notebook, 200 pages/", 5, [1, 2, 4]],
  ["LED bulb, 9 W/", 3, [1, 2]],
  ["Water bottle/Blue", 1, [1]],
  ["Water bottle/Green", 1, [1]],
  ["Cotton shirt/M", 1, [1]],
  ["Cotton shirt/L", 1, [1]],
];
/** Customers for each hour from 9 am: some in the morning, most in the evening. */
const HOURS = [2, 4, 5, 3, 1, 1, 2, 4, 7, 9, 6, 2];

/** Small repeatable random numbers from 0 to 1. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1_103_515_245 + 12_345) % 2_147_483_648;
    return value / 2_147_483_648;
  };
}

export function pastSales(now: number): PastSale[] {
  const random = seeded(2026);
  const pick = <T>(items: readonly T[], weight: (item: T) => number): T => {
    let left = random() * items.reduce((sum, item) => sum + weight(item), 0);
    return items.find((item) => (left -= weight(item)) < 0) ?? items[items.length - 1];
  };
  const one = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const hours = HOURS.map((weight, position) => ({ hour: position + 9, weight }));
  const sales: PastSale[] = [];
  for (let back = HISTORY_DAYS; back >= LAST_DAY; back -= 1) {
    const day = addDays(daysAgoKey(0, now), -back);
    const weekday = new Date(day).getUTCDay();
    // Busier at the weekend, and a little more each week.
    const count = Math.round((weekday === 0 ? 5 : weekday === 6 ? 4 : 2.2) + ((HISTORY_DAYS - back) / HISTORY_DAYS) * 1.4 + random() * 1.6);
    const times = Array.from({ length: count }, () => pick(hours, (item) => item.weight).hour * 60 + Math.floor(random() * 60)).sort((a, b) => a - b);
    for (const minutes of times) {
      const goods = new Map<string, number>();
      const add = ([key, , amounts]: (typeof GOODS)[number]) => goods.set(key, one(amounts));
      for (let item = 0; item < 1 + Math.floor(random() * 2.4); item += 1) add(pick(GOODS, ([, weight]) => weight));
      // Rice and dal are cooked together, so they are often bought together.
      if (goods.has("Basmati rice/") && random() < 0.5) add(GOODS[1]);
      const shop = random() < 0.62 ? "main" : "station";
      const online = shop === "main" && random() < 0.22;
      sales.push({
        at: new Date(Date.parse(`${day}T00:00:00+05:30`) + minutes * 60_000).toISOString(),
        shop,
        payment: random() < 0.45 ? "upi" : "cash",
        goods: [...goods],
        online: online ? { customer: Math.floor(random() ** 1.6 * 12), rejected: random() < 0.14 ? one(["Out of stock", "Too far to deliver"]) : "", wait: 2 + Math.floor(random() * 16) } : null,
      });
    }
  }
  return sales;
}

/** What the history sells of each product, so the first stock can be that much more. */
export function soldBefore(sales: PastSale[]): Map<string, number> {
  const sums = new Map<string, number>();
  for (const sale of sales) {
    if (sale.online?.rejected) continue;
    for (const [key, quantity] of sale.goods) sums.set(`${sale.shop}/${key}`, (sums.get(`${sale.shop}/${key}`) ?? 0) + quantity);
  }
  return sums;
}
