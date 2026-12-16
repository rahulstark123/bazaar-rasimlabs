/** Quantities are whole thousandths of a unit: 2.5 kg is 2500. No floating point anywhere. */
export const UNITS = ["piece", "kg", "gram", "litre", "metre", "box"] as const;
export type Unit = (typeof UNITS)[number];

const DECIMAL_UNITS: ReadonlySet<Unit> = new Set(["kg", "litre", "metre"]);
export const allowsDecimals = (unit: Unit) => DECIMAL_UNITS.has(unit);

export const ONE = 1000;
export const MAX_QUANTITY = 1_000_000 * ONE;

/** Reads "2.5" as 2500. Null when it is not a plain number with up to 3 decimals. */
export function parseQuantity(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,3}))?$/.exec(text.trim().replace(/,/g, ""));
  if (!match) return null;
  const quantity = Number(match[1]) * ONE + Number((match[2] ?? "").padEnd(3, "0"));
  return quantity <= MAX_QUANTITY ? quantity : null;
}

const whole = new Intl.NumberFormat("en-IN");

/** 2500 becomes "2.5". */
export function formatQuantity(quantity: number): string {
  const absolute = Math.abs(quantity);
  const rest = absolute % ONE;
  const decimals = rest ? `.${String(rest).padStart(3, "0").replace(/0+$/, "")}` : "";
  return `${quantity < 0 ? "−" : ""}${whole.format((absolute - rest) / ONE)}${decimals}`;
}

/** Price of a quantity in paise, rounded to the nearest paisa. */
export function lineTotal(pricePaise: number, quantity: number): number {
  return Number((BigInt(pricePaise) * BigInt(quantity) + BigInt(ONE / 2)) / BigInt(ONE));
}
