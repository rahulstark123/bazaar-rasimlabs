import { describe, expect, it } from "vitest";
import { calculate, cashTotal, discount, gst, margin, parseRate, perUnit, priceWithMarkup } from "@/lib/tools";

describe("shop tools", () => {
  it("work out the calculator like a shop calculator", () => {
    expect(calculate("40×3−10")).toBe(110);
    expect(calculate("2+3×4")).toBe(14);
    expect(calculate("200−10%")).toBe(180);
    expect(calculate("1000+18%")).toBe(1180);
    expect(calculate("50%")).toBe(0.5);
    expect(calculate("10÷4")).toBe(2.5);
    expect(calculate("-5+2")).toBe(-3);
    expect(calculate("1÷3")).toBe(0.33);
    expect([calculate("5÷0"), calculate("5+"), calculate("×5"), calculate("abc"), calculate("")]).toEqual([null, null, null, null, null]);
  });
  it("read rates", () => {
    expect([parseRate("18"), parseRate("0.25"), parseRate("5%"), parseRate("101"), parseRate("x")]).toEqual([1800, 25, 500, null, null]);
  });
  it("add GST or take it out", () => {
    expect(gst(10_000, 1800, false)).toEqual({ base: 10_000, tax: 1800, total: 11_800, central: 900, state: 900 });
    expect(gst(11_800, 1800, true)).toEqual({ base: 10_000, tax: 1800, total: 11_800, central: 900, state: 900 });
    const odd = gst(10_001, 500, true);
    expect(odd.base + odd.tax).toBe(10_001);
    expect(odd.central + odd.state).toBe(odd.tax);
  });
  it("find the margin and a price", () => {
    expect(margin(8000, 10_000)).toEqual({ cost: 8000, price: 10_000, profit: 2000, margin: 2000, markup: 2500 });
    expect(margin(0, 0).margin).toBeNull();
    expect(priceWithMarkup(8000, 2500)).toBe(10_000);
  });
  it("give a discount that never goes below zero", () => {
    expect(discount(50_000, { rate: 1000 })).toEqual({ before: 50_000, off: 5000, after: 45_000, rate: 1000 });
    expect(discount(5000, { paise: 9000 }).after).toBe(0);
  });
  it("work out the price per kilo, litre and piece", () => {
    expect(perUnit(4000, 250, "g")).toEqual({ per: "kg", each: 16_000, small: "100 g", perSmall: 1600 });
    expect(perUnit(9000, 1.5, "l")?.each).toBe(6000);
    expect(perUnit(6000, 12, "piece")?.each).toBe(500);
    expect(perUnit(100, 0, "kg")).toBeNull();
  });
  it("count the cash", () => {
    expect(cashTotal({ notes: { 500: 3, 10: 2 }, coins: 1550 })).toBe(153_550);
  });
});
