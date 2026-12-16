import { describe, expect, it } from "vitest";
import { demoReducer, freeToSell, initialStock, type DemoAction } from "@/lib/demo-stock";
import { formatPaise } from "@/lib/money";

const run = (...actions: DemoAction[]) => actions.reduce(demoReducer, initialStock);

describe("formatPaise", () => {
  it("uses Indian grouping and shows paise only when needed", () => {
    expect(formatPaise(12500000)).toBe("₹1,25,000");
    expect(formatPaise(34905)).toBe("₹349.05");
    expect(formatPaise(-5000)).toBe("-₹50");
    expect(formatPaise(0)).toBe("₹0");
  });
  it("rejects fractions of a paisa", () => {
    expect(() => formatPaise(10.5)).toThrow(RangeError);
  });
});

describe("demo stock", () => {
  it("never sells more than is free", () => {
    const stock = run("order", "order", "sell", "sell", "sell", "sell", "order");
    expect(stock).toMatchObject({ onShelf: 2, reserved: 2 });
    expect(freeToSell(stock)).toBe(0);
  });
  it("always matches its entries", () => {
    const stock = run("sell", "order", "cancel", "order", "sell");
    expect(stock.entries.reduce((sum, entry) => sum + entry.change, 0)).toBe(freeToSell(stock));
  });
  it("releases only what was kept aside", () => {
    expect(run("cancel")).toBe(initialStock);
    expect(freeToSell(run("order", "cancel"))).toBe(5);
  });
});
