import { describe, expect, it } from "vitest";
import { emailSchema, loginSchema, newPasswordSchema, ownerSchema, shopSchema } from "@/lib/auth-schema";
import { isShopCode, isSlug, newShopCode, shopPath, slugify } from "@/lib/slug";
import { countryOfPhone } from "@/lib/world-phone";

const owner = { country: "IN", name: "Asha", email: "asha@example.com", password: "my shop 2026", confirm: "my shop 2026", terms: true };
const problems = (change: object) => (ownerSchema.safeParse({ ...owner, phone: "9876543210", ...change }).error?.issues ?? []).map((issue) => issue.path[0]);
const both = (password: string) => ({ password, confirm: password });
const shop = { shopName: "Sharma Store", type: "kirana", otherType: "", country: "IN", state: "Bihar", city: "Patna", slug: "sharma-store" };

describe("slug", () => {
  it("makes an address from a shop name", () => {
    expect(slugify("Sharma & Sons, Delhi")).toBe("sharma-and-sons-delhi");
    expect(slugify("Raja's Café")).toBe("rajas-cafe");
    expect(slugify("शर्मा स्टोर")).toBe("");
    expect(isSlug(slugify(`${"a".repeat(39)} b`))).toBe(true);
  });
  it("rejects bad addresses", () => {
    for (const bad of ["ab", "-shop", "my--shop", "My-Shop", "a/b", "a".repeat(41)]) expect(isSlug(bad)).toBe(false);
  });
});

describe("shop code", () => {
  it("makes six letters and digits that are not a page of Bazaar", () => {
    const codes = Array.from({ length: 2000 }, newShopCode);
    expect(codes.every(isShopCode)).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.join("")).not.toMatch(/[01ilo]/);
    for (const page of ["signup", "orders", "abc12", "AB12CD", "234567"]) expect(isShopCode(page)).toBe(false);
    expect(shopPath({ code: "k7m2qx", slug: "sharma-store" })).toBe("/k7m2qx/sharma-store");
  });
});

describe("account forms", () => {
  it("accepts Indian mobile numbers in common forms", () => {
    for (const phone of ["9876543210", "098765 43210", "+91 98765-43210", "919876543210"])
      expect(ownerSchema.parse({ ...owner, phone }).phone).toBe("+919876543210");
    expect(ownerSchema.parse({ ...owner, phone: "9198765432" }).phone).toBe("+919198765432");
    for (const phone of ["", "12345", "5876543210", "98765432101"]) expect(ownerSchema.safeParse({ ...owner, phone }).success).toBe(false);
  });
  it("cleans the email", () => {
    expect(emailSchema.parse({ email: " Asha@Example.com " }).email).toBe("asha@example.com");
    expect(emailSchema.safeParse({ email: "asha@" }).success).toBe(false);
  });
  it("needs a password that is not easy to guess", () => {
    expect(problems({})).toEqual([]);
    for (const bad of ["", "short", "12345678", "aaaaaaaa", "Password1", "a".repeat(73), "9876543210", "+91 98765 43210", "Asha@example.com"]) expect(problems(both(bad))).toContain("password");
  });
  it("needs the same password twice and a tick, and says all problems together", () => {
    expect(problems({ confirm: "my shop 2025" })).toEqual(["confirm"]);
    expect(problems({ terms: false })).toEqual(["terms"]);
    expect(problems({ name: "", confirm: "x", terms: false }).sort()).toEqual(["confirm", "name", "terms"]);
    expect(newPasswordSchema.safeParse({ password: "my shop 2026", confirm: "other one" }).success).toBe(false);
  });
  it("logs in with an email or a mobile number", () => {
    const account = (value: string) => loginSchema.safeParse({ account: value, password: "x" }).data?.account;
    expect(account("98765 43210")).toBe("+919876543210");
    expect(account(" Asha@Example.com ")).toBe("asha@example.com");
    expect(account("asha")).toBeUndefined();
    expect(loginSchema.safeParse({ account: "9876543210", password: "" }).success).toBe(false);
  });
  it("accepts mobile numbers of other countries", () => {
    const read = (phone: string, country: string) => ownerSchema.safeParse({ ...owner, phone, country }).data?.phone;
    expect(read("050 123 4567", "AE")).toBe("+971501234567");
    expect(read("+971 50 123 4567", "IN")).toBe("+971501234567");
    expect(read("12345", "AE")).toBeUndefined();
    expect(read("9876543210", "ZZ")).toBeUndefined();
    expect(loginSchema.parse({ account: "+971 50 123 4567", password: "x" }).account).toBe("+971501234567");
    expect(countryOfPhone("+971501234567")).toBe("AE");
    expect(countryOfPhone(null)).toBe("IN");
  });
  it("asks what is sold only for something else", () => {
    expect(shopSchema.parse({ ...shop, otherType: "left over" }).otherType).toBeNull();
    expect(shopSchema.safeParse({ ...shop, type: "other" }).error?.issues[0].path).toEqual(["otherType"]);
    expect(shopSchema.parse({ ...shop, type: "other", otherType: " Furniture " }).otherType).toBe("Furniture");
    expect(shopSchema.safeParse({ ...shop, state: "" }).success).toBe(false);
  });
  it("needs a shop type", () => {
    expect(shopSchema.safeParse(shop).success).toBe(true);
    expect(shopSchema.safeParse({ ...shop, type: "" }).success).toBe(false);
  });
});
