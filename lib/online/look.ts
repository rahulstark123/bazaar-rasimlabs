/** How a shop's public page looks. The owner chooses it on the "Online shop" screen. */
export const DESIGNS = ["daily", "fashion", "electronics", "gifts"] as const;
export type Design = (typeof DESIGNS)[number];

export type Look = {
  design: Design;
  /** The main colour as #rrggbb. Darker and lighter shades are worked out from it. */
  colour: string;
  letters: "classic" | "modern";
  awning: boolean;
  logo: string | null;
  cover: string | null;
  /** One line above the name board, such as an offer or a holiday. */
  notice: string;
  /** Products shown first, in this order. */
  picks: string[];
  /** Category order. Categories not listed come after these. */
  categories: string[];
  /** Sent with the link on WhatsApp. Empty means the usual words. */
  message: string;
};

export const MAX_PICKS = 6;
export const NOTICE_MAX = 90;
export const MESSAGE_MAX = 200;
export const COLOURS = { cobalt: "#1f3fbf", leaf: "#1c7a43", teal: "#0d6f74", maroon: "#9b1c31", rust: "#b04a0c", rose: "#b8235f", plum: "#7a2a86", charcoal: "#3a3d47" };

export const newLook = (): Look => ({ design: "daily", colour: COLOURS.cobalt, letters: "classic", awning: true, logo: null, cover: null, notice: "", picks: [], categories: [], message: "" });

type Rgb = [number, number, number];
const read = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const write = (colour: Rgb) => `#${colour.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
const mix = (from: Rgb, to: number, share: number) => from.map((part) => part + (to - part) * share) as Rgb;

function brightness(hex: string): number {
  const [red, green, blue] = read(hex).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast between two colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const isColour = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

function darkenUntil(colour: Rgb, against: string, enough: number): string {
  for (let share = 0; share < 1; share += 0.02) {
    const shade = write(mix(colour, 0, share));
    if (contrast(shade, against) >= enough) return shade;
  }
  return "#000000";
}

/** Safe shades for any colour an owner picks: a pale one is made darker, so words on it can always be read. */
export function shadesOf(colour: string) {
  const base = read(isColour(colour) ? colour : COLOURS.cobalt);
  const tint = write(mix(base, 255, 0.93));
  return { brand: darkenUntil(base, tint, 4.6), deep: darkenUntil(mix(base, 0, 0.45), "#ebdabf", 9), tint, soft: write(mix(base, 255, 0.74)) };
}

/** The shop page reads its colours and letters from these variables. */
export function lookStyle({ colour, letters }: Pick<Look, "colour" | "letters">): Record<string, string> {
  const font: Record<string, string> = letters === "modern" ? { "--font-serif": "var(--font-instrument)" } : {};
  if (colour === COLOURS.cobalt) return font;
  const { brand, deep, tint, soft } = shadesOf(colour);
  return { ...font, "--brand": brand, "--ring": brand, "--color-cobalt-700": brand, "--color-cobalt-950": deep, "--color-cobalt-50": tint, "--color-cobalt-200": soft };
}

export function orderCategories(names: string[], order: string[]): string[] {
  const place = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return [...names].sort((a, b) => place(a) - place(b));
}

/** Price limits worth showing for these prices: each one leaves something in and something out. */
export function budgetsFor(prices: number[]): number[] {
  return [10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000].filter((limit) => prices.some((price) => price <= limit) && prices.some((price) => price > limit)).slice(0, 4);
}

/** The design screen shows the real page in a frame and sends it the unsaved design. */
export const PREVIEW_READY = "bazaar-preview-ready";
export const PREVIEW_LOOK = "bazaar-preview-look";
