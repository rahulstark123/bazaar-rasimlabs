const rupees = new Intl.NumberFormat("en-IN");

/** Shows whole paise as rupees in the Indian style: 12500000 becomes ₹1,25,000. Integer maths only. */
export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new RangeError("Money must be a whole number of paise");
  const absolute = Math.abs(paise);
  const rest = absolute % 100;
  const whole = rupees.format((absolute - rest) / 100);
  return `${paise < 0 ? "-" : ""}₹${whole}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

const MAX_RUPEES = 10_000_000;

/** Reads "1,250.50" as 125050 paise without floating point. Null when it is not a valid amount. */
export function parseRupees(text: string): number | null {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text.trim().replace(/[₹,\s]/g, ""));
  if (!match || Number(match[1]) > MAX_RUPEES) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** For filling a form field: 125050 becomes "1250.50". */
export const paiseToInput = (paise: number | null) => (paise === null ? "" : paise % 100 ? `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, "0")}` : String(paise / 100));
