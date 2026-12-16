import { describe, expect, it } from "vitest";
import { emailSchema, ownerSchema, shopSchema } from "@/lib/auth-schema";
import { isReservedSlug, isSlug, slugify } from "@/lib/slug";

const owner = { name: "Asha", email: "asha@example.com" };
const shop = { shopName: "Sharma Store", type: "kirana", city: "Patna", slug: "sharma-store" };

describe("slug", () => {
  it("makes an address from a shop name", () => {
    expect(slugify("Sharma & Sons, Delhi")).toBe("sharma-and-sons-delhi");
    expect(slugify("Raja's Café")).toBe("rajas-cafe");
    expect(slugify("शर्मा स्टोर")).toBe("");
    expect(isSlug(slugify(`${"a".repeat(39)} b`))).toBe(true);
  });
  it("rejects bad and reserved addresses", () => {
    for (const bad of ["ab", "-shop", "my--shop", "My-Shop", "a/b", "a".repeat(41)]) expect(isSlug(bad)).toBe(false);
    for (const taken of ["login", "signup", "dashboard", "pricing", "api"]) expect(isReservedSlug(taken)).toBe(true);
    expect(shopSchema.safeParse({ ...shop, slug: "login" }).success).toBe(false);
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
  it("needs a shop type", () => {
    expect(shopSchema.safeParse(shop).success).toBe(true);
    expect(shopSchema.safeParse({ ...shop, type: "" }).success).toBe(false);
  });
});
