import { describe, expect, it } from "vitest";
import type { Outcome } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import { createSampleState } from "@/lib/inventory/sample";
import { newPaySettings, payAccounts, putPayAccountFirst, removePayAccount, savePay, savePayAccount, upiLink } from "@/lib/payments";
import { bankSchema, payAccountSchema, payLinkSchema } from "@/lib/payments-schema";
import { placeWebOrder } from "@/lib/online/orders";

const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome;
};
const base = { ...createSampleState(), pay: newPaySettings() };
const [main, station] = base.shops;
const account = { name: "Asha Sharma", upi: "asha@sample", photo: null, shopIds: [] as string[] };

it("makes a UPI link with the exact amount", () => {
  expect(upiLink(account)).toBe("upi://pay?pa=asha@sample&pn=Asha%20Sharma&cu=INR");
  expect(upiLink({ upi: "a.b@sample", name: "A & B" }, 120_05, "B-101")).toBe("upi://pay?pa=a.b@sample&pn=A%20%26%20B&am=120.05&cu=INR&tn=B-101");
});

it("uses a shop's own account before the one for every shop", () => {
  const first = must(savePayAccount(base, account));
  const second = must(savePayAccount(first.state, { ...account, upi: "station@sample", shopIds: [station.id] }));
  expect(payAccounts(second.state.pay, station.id).map((item) => item.id)).toEqual([second.id, first.id]);
  expect(payAccounts(second.state.pay, main.id).map((item) => item.id)).toEqual([first.id]);
  expect(must(putPayAccountFirst(second.state, second.id)).state.pay.accounts[0].id).toBe(second.id);
  expect(must(removePayAccount(second.state, first.id)).state.pay.accounts).toHaveLength(1);
  expect(savePayAccount(first.state, { ...account, upi: "ASHA@sample" })).toMatchObject({ ok: false, error: "upiTwice" });
  expect(must(savePayAccount(first.state, { ...account, name: "New" }, first.id)).state.pay.accounts).toMatchObject([{ id: first.id, name: "New" }]);
});

it("keeps one way to pay online, and refuses the one that is off", () => {
  expect(savePay(base, { online: { cash: false, upi: false } })).toMatchObject({ ok: false, error: "noPayWay" });
  const { state } = must(savePay(base, { online: { cash: false, upi: true } }));
  const order = (payment: "cash" | "upi") =>
    placeWebOrder(state, { shopId: main.id, way: "pickup", name: "A", phone: "1", address: "", note: "", payment, cart: { [state.products.find((item) => item.name === "Basmati rice")!.variants[0].id]: ONE } }, new Date().toISOString());
  expect(order("cash")).toMatchObject({ ok: false, error: "payOff" });
  expect(order("upi").ok).toBe(true);
});

describe("forms", () => {
  const form = { qr: "make", name: "Asha", upi: "asha@sample", photo: null, every: true, shopIds: [] };
  const paths = (input: unknown) => payAccountSchema.safeParse(input).error?.issues.map((issue) => issue.path.join("."));
  it("needs a UPI ID or a photo", () => {
    expect(paths(form)).toBeUndefined();
    expect(paths({ ...form, upi: "asha" })).toEqual(["upi"]);
    expect(paths({ ...form, upi: "asha@bank&am=1" })).toEqual(["upi"]);
    expect(paths({ ...form, qr: "photo", upi: "" })).toEqual(["photo"]);
    expect(paths({ ...form, qr: "photo", upi: "", photo: "data:image/jpeg;base64,x" })).toBeUndefined();
    expect(paths({ ...form, every: false })).toEqual(["shopIds"]);
  });
  it("drops the photo when the QR code is made", () => {
    expect(payAccountSchema.parse({ ...form, photo: "data:image/jpeg;base64,x" }).photo).toBeNull();
  });
  it("takes only safe links and real-looking bank details", () => {
    const link = (url: string) => payLinkSchema.safeParse({ company: "Razorpay", url }).success;
    expect(link("https://razorpay.me/@sample")).toBe(true);
    for (const bad of ["http://razorpay.me/x", "javascript:alert(1)", "razorpay.me/x", "https://localhost", "https://razorpay.me@bad.example/x"]) expect(link(bad)).toBe(false);
    expect(bankSchema.safeParse({ holder: "Asha", account: "123456789", ifsc: "abcd0123456" }).success).toBe(true);
    expect(bankSchema.safeParse({ holder: "Asha", account: "1234", ifsc: "abcd1123456" }).error?.issues).toHaveLength(2);
  });
});
