/**
 * Small sums a shop does all day: a calculator, GST, margin, discount, price per kilo and counting the cash.
 * Money is in whole paise and rates are in hundredths of a percent, so nothing is lost to floating point.
 */

/** "18" or "0.25" as hundredths of a percent: 1800 or 25. Null when it is not a rate from 0 to 100. */
export function parseRate(text: string): number | null {
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(text.trim().replace(/%$/, ""));
  if (!match) return null;
  const rate = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return rate <= 10_000 ? rate : null;
}
export const formatRate = (rate: number) => `${rate / 100}%`;
const share = (paise: number, rate: number) => Math.round((paise * rate) / 10_000);

export type Gst = { base: number; tax: number; total: number; central: number; state: number };
/** GST on top of a price, or taken out of a price that already has it. Central and state GST are half each. */
export function gst(paise: number, rate: number, included: boolean): Gst {
  const base = included ? Math.round((paise * 10_000) / (10_000 + rate)) : paise;
  const tax = included ? paise - base : share(paise, rate);
  const central = Math.floor(tax / 2);
  return { base, tax, total: base + tax, central, state: tax - central };
}

export type Margin = { cost: number; price: number; profit: number; /** of the selling price */ margin: number | null; /** on the cost */ markup: number | null };
const percentOf = (part: number, whole: number) => (whole > 0 ? Math.round((part * 10_000) / whole) : null);
/** The profit between a cost and a selling price. */
export function margin(cost: number, price: number): Margin {
  const profit = price - cost;
  return { cost, price, profit, margin: percentOf(profit, price), markup: percentOf(profit, cost) };
}
/** The selling price after adding a share on top of the cost. */
export const priceWithMarkup = (cost: number, markup: number) => cost + share(cost, markup);

export type Discount = { before: number; off: number; after: number; rate: number | null };
/** A discount given as a rate or as rupees. It never goes below zero. */
export function discount(before: number, by: { rate: number } | { paise: number }): Discount {
  const off = Math.min(before, "rate" in by ? share(before, by.rate) : by.paise);
  return { before, off, after: before - off, rate: percentOf(off, before) };
}

export const PACK_UNITS = ["g", "kg", "ml", "l", "piece"] as const;
export type PackUnit = (typeof PACK_UNITS)[number];
/** Grams, millilitres or pieces in one of each unit. */
const SMALL: Record<PackUnit, number> = { g: 1, kg: 1000, ml: 1, l: 1000, piece: 1 };
export type PerUnit = { per: "kg" | "l" | "piece"; each: number; small: "100 g" | "100 ml" | null; perSmall: number | null };
/** What one kilo, litre or piece costs, from the price of a pack. Null when the size is not more than zero. */
export function perUnit(paise: number, size: number, unit: PackUnit): PerUnit | null {
  if (!(size > 0) || !Number.isFinite(size)) return null;
  const small = size * SMALL[unit];
  if (unit === "piece") return { per: "piece", each: Math.round(paise / small), small: null, perSmall: null };
  const weight = unit === "g" || unit === "kg";
  return { per: weight ? "kg" : "l", each: Math.round((paise * 1000) / small), small: weight ? "100 g" : "100 ml", perSmall: Math.round((paise * 100) / small) };
}

/** Notes and coins in India, in rupees. Coins are counted as one sum. */
export const NOTES = [500, 200, 100, 50, 20, 10] as const;
export type CashCount = { notes: Partial<Record<(typeof NOTES)[number], number>>; coins: number };
/** The whole cash, in paise. */
export const cashTotal = ({ notes, coins }: CashCount) => NOTES.reduce((sum, note) => sum + note * 100 * (notes[note] ?? 0), 0) + coins;

/**
 * Works out what is typed on the calculator, such as "1250+18%" or "40×3−10". × and ÷ go before + and −.
 * A % after + or − is a share of what comes before it, as on a shop calculator: 200−10% is 180. Null when it cannot be worked out.
 */
export function calculate(typed: string): number | null {
  const tokens = typed.replace(/\s+/g, "").match(/\d+(?:\.\d+)?%?|\.\d+%?|[+\-−×÷*/]/g);
  if (!tokens || tokens.join("") !== typed.replace(/\s+/g, "")) return null;
  const numberOf = (token: string) => Number(token.replace("%", ""));
  // Turn + and − into the signs of the terms that follow them.
  const terms: { sign: 1 | -1; parts: { op: "×" | "÷"; token: string }[] }[] = [];
  let sign: 1 | -1 = 1;
  let op: "×" | "÷" | null = null;
  let expectNumber = true;
  for (const token of tokens) {
    if (/[+\-−]/.test(token) && token.length === 1) {
      if (expectNumber && terms.length === 0 && !op) {
        sign = token === "+" ? 1 : -1;
        continue;
      }
      if (expectNumber) return null;
      sign = token === "+" ? 1 : -1;
      op = null;
      expectNumber = true;
      continue;
    }
    if (/[×÷*/]/.test(token)) {
      if (expectNumber) return null;
      op = token === "×" || token === "*" ? "×" : "÷";
      expectNumber = true;
      continue;
    }
    if (!expectNumber) return null;
    if (op) terms.at(-1)!.parts.push({ op, token });
    else terms.push({ sign, parts: [{ op: "×", token }] });
    expectNumber = false;
  }
  if (expectNumber || terms.length === 0) return null;
  let sum = 0;
  for (const term of terms) {
    let value = 1;
    for (const [index, { op: by, token }] of term.parts.entries()) {
      let number = numberOf(token);
      const percent = token.endsWith("%");
      // A lone percent after + or − is a share of the sum so far; elsewhere it is a hundredth.
      if (percent) number = index === 0 && term !== terms[0] && term.parts.length === 1 ? (sum * number) / 100 : number / 100;
      if (by === "÷" && number === 0) return null;
      value = by === "×" ? value * number : value / number;
    }
    sum += term.sign * value;
  }
  return Number.isFinite(sum) ? Math.round(sum * 100) / 100 : null;
}
