import { describe, expect, it } from "vitest";
import { COLOURS, budgetsFor, contrast, lookStyle, newLook, orderCategories, shadesOf } from "@/lib/online/look";

describe("colours", () => {
  it.each([...Object.values(COLOURS), "#ffffff", "#ffe600", "#00ff88", "#000000", "#ff99cc", "#777777"])("%s stays readable", (colour) => {
    const { brand, deep, tint } = shadesOf(colour);
    expect(contrast("#ffffff", brand)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(brand, tint)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ebdabf", deep)).toBeGreaterThanOrEqual(7);
  });
  it("keeps a good colour as it is, and survives a broken one", () => {
    expect(shadesOf(COLOURS.leaf).brand).toBe(COLOURS.leaf);
    expect(shadesOf("red")).toEqual(shadesOf(COLOURS.cobalt));
  });
  it("changes nothing for the usual design", () => expect(lookStyle(newLook())).toEqual({}));
});

it("puts chosen categories first and keeps the rest in order", () => {
  expect(orderCategories(["Oil", "Soap", "Grains"], ["Grains", "Gone"])).toEqual(["Grains", "Oil", "Soap"]);
});

it("offers only budgets that split the goods", () => {
  expect(budgetsFor([4_500, 11_000, 34_900])).toEqual([10_000, 20_000]);
  expect(budgetsFor([])).toEqual([]);
});
