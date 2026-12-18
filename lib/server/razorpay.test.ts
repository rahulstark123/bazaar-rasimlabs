import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("Razorpay's answer", () => {
  const signed = (text: string, key = "test-key") => createHmac("sha256", key).update(text).digest("hex");
  it("is believed only with the right signature", async () => {
    const { isSigned } = await import("@/lib/server/razorpay");
    const check = (signature: string, paymentId = "pay_1") => isSigned("order_1", paymentId, signature, "test-key");
    expect(check(signed("order_1|pay_1"))).toBe(true);
    expect(check(signed("order_1|pay_1"), "pay_2")).toBe(false);
    expect(check(signed("order_1|pay_1", "other-key"))).toBe(false);
    expect(check("")).toBe(false);
    expect(isSigned("order_1", "pay_1", signed("order_1|pay_1", "x"), "")).toBe(false);
  });
});
