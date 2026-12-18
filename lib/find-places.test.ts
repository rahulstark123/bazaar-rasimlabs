import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findPlaces } from "@/lib/find-places";

describe("places", () => {
  it("shows names that start with the typed text first", () => {
    const names = ["Navi Mumbai", "Mumbai", "Pune", "Orāi"];
    expect(findPlaces(names, "mum")).toEqual(["Mumbai", "Navi Mumbai"]);
    expect(findPlaces(names, "orai")).toEqual(["Orāi"]);
    expect(findPlaces(names, "", 2)).toEqual(["Navi Mumbai", "Mumbai"]);
    expect(findPlaces(names, "xyz")).toEqual([]);
  });
  it("has every state of India, with the same names on the server", () => {
    const list = JSON.parse(readFileSync("public/places/IN.json", "utf8")) as [string, string[]][];
    expect(list).toHaveLength(36);
    expect(list.find(([state]) => state === "Bihar")?.[1]).toContain("Patna");
    expect(list.map(([state]) => state)).toEqual(JSON.parse(readFileSync("lib/server/countries.json", "utf8")).IN[1]);
  });
});
