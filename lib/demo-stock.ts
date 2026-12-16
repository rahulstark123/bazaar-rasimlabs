/** The small stock model behind the landing page demo. It follows the product's rule: every change is an entry. */
export type EntryKind = "opening" | "counterSale" | "reserved" | "released";
export type DemoAction = "sell" | "order" | "cancel" | "reset";

export type DemoStock = {
  onShelf: number;
  reserved: number;
  /** Newest first. `free` is what was left to sell after the entry. */
  entries: { id: number; kind: EntryKind; change: number; free: number }[];
};

const OPENING = 5;

export const initialStock: DemoStock = {
  onShelf: OPENING,
  reserved: 0,
  entries: [{ id: 1, kind: "opening", change: OPENING, free: OPENING }],
};

export const freeToSell = (stock: DemoStock) => stock.onShelf - stock.reserved;

function record(stock: DemoStock, kind: EntryKind, change: number, next: Pick<DemoStock, "onShelf" | "reserved">): DemoStock {
  const entry = { id: stock.entries[0].id + 1, kind, change, free: next.onShelf - next.reserved };
  return { ...next, entries: [entry, ...stock.entries] };
}

export function demoReducer(stock: DemoStock, action: DemoAction): DemoStock {
  const { onShelf, reserved } = stock;
  switch (action) {
    case "sell":
      return freeToSell(stock) > 0 ? record(stock, "counterSale", -1, { onShelf: onShelf - 1, reserved }) : stock;
    case "order":
      return freeToSell(stock) > 0 ? record(stock, "reserved", -1, { onShelf, reserved: reserved + 1 }) : stock;
    case "cancel":
      return reserved > 0 ? record(stock, "released", 1, { onShelf, reserved: reserved - 1 }) : stock;
    case "reset":
      return initialStock;
  }
}
