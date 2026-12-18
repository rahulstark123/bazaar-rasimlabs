import { z } from "zod";
import type { Actor, ErrorCode, Outcome, State } from "@/lib/inventory/model";
import { FOODS, MAX_FACTS, MAX_PHOTOS, STOCK_KINDS, TAGS, addShop, findVariant, recordStock, saveMember, saveProduct, sell } from "@/lib/inventory/model";
import { cancelTaken, deleteCustomer, saveCustomer, takePayment } from "@/lib/inventory/customers";
import { GST_MODES, PAY_MODES, cancelBill, cancelPayment, moveOrder, payVendor, saveBill, saveOrder, saveVendor } from "@/lib/inventory/purchases";
import { MAX_QUANTITY, ONE, UNITS, allowsDecimals } from "@/lib/inventory/quantity";
import { returnSale } from "@/lib/inventory/sales";
import { deleteShop, renameShop } from "@/lib/inventory/shops";
import { LOSSES, cancelTransfer, receiveTransfer, sendTransfer } from "@/lib/inventory/transfers";
import { DESIGNS, MAX_PICKS, MESSAGE_MAX, NOTICE_MAX } from "@/lib/online/look";
import { moveWebOrder, payWebOrder, placeWebOrder } from "@/lib/online/orders";
import { saveOnline } from "@/lib/online/shop";
import { ACCOUNT_NUMBER, IFSC, UPI_ID, payLinkSchema } from "@/lib/payments-schema";
import { putPayAccountFirst, removePayAccount, savePay, savePayAccount } from "@/lib/payments";
import type { PhotoKind } from "@/lib/photo-kinds";
import { isTimeZone } from "@/lib/inventory/time";
import type { Feature } from "@/lib/plans";
import { SLUG_MAX } from "@/lib/slug";

/**
 * Everything that can be changed in the owner app, each with its own address: POST /api/business/sell.
 * The browser sends only what the person typed. The server checks it here, reads the tables and works out the result itself.
 */

/** Which of the long lists a change has to look at. Shops, products, stock, open online orders and transfers on the way are always read. */
export type Focus = {
  /** Every list, complete. */
  all?: boolean;
  /** A bill, its returns, and the account of its customer. */
  sale?: string | null;
  /** A customer with their bills and payments. */
  customer?: string | null;
  /** A customer's payment, with that customer. */
  taken?: string | null;
  /** All customers, without their bills. */
  people?: boolean;
  /** Vendors with their orders, bills and payments. */
  buying?: boolean;
  webOrder?: string | null;
  transfer?: string | null;
};

export type Command<In extends z.ZodType = z.ZodType> = {
  input: In;
  focus?: (input: z.output<In>) => Focus;
  /** The photos in it, so the server can check that this business uploaded them. */
  photos?: (input: z.output<In>) => [PhotoKind, string | null | undefined][];
  /** The part of a paid plan that this change needs, if any. */
  needs?: (input: z.output<In>) => Feature | null;
  run: (state: State, input: z.output<In>, actor: Actor) => Outcome;
};
const command = <In extends z.ZodType>(parts: Command<In>) => parts;

/* What may come in */

const MOST_PAISE = 1_000_000_000_000;
const MOST_LINES = 300;
const id = z.string().regex(/^[a-z]\d{1,9}$/);
const ids = z.array(id).max(5000);
const text = (max: number) => z.string().trim().max(max);
const name = (max: number) => text(max).min(1);
const money = z.int().min(0).max(MOST_PAISE);
const signed = z.int().min(-MOST_PAISE).max(MOST_PAISE);
const quantity = z.int().min(0).max(MAX_QUANTITY);
const date = z.iso.date();
const phone = z.string().regex(/^(\+\d{8,15})?$/);
const photo = z.string().max(400);
const payment = z.enum(["cash", "upi"]);
const lines = z.array(z.object({ variantId: id, quantity })).max(MOST_LINES);
const reason = text(120);

const product = z
  .object({
    name: name(100),
    category: text(40),
    brand: text(40),
    unit: z.enum(UNITS),
    gst: z.int().min(0).max(100),
    hsn: z.string().regex(/^(\d{4}|\d{6}|\d{8})?$/),
    photos: z.array(photo).max(MAX_PHOTOS),
    about: z.object({ description: text(1000), facts: z.array(z.object({ label: text(40), value: text(120) })).max(MAX_FACTS), food: z.enum(FOODS), tag: z.enum(TAGS), searchWords: text(120) }),
    lowAt: quantity,
    batch: text(40),
    expiry: date.nullable(),
    variants: z
      .array(z.object({ id: id.optional(), label: text(40), sku: text(40), barcode: text(40), mrp: money.nullable(), price: money, cost: money.nullable(), opening: quantity }))
      .min(1)
      .max(100),
  })
  .refine(({ variants }) => variants.every(({ mrp, price }) => mrp === null || price <= mrp))
  .refine(({ unit, lowAt, variants }) => allowsDecimals(unit) || [lowAt, ...variants.map((variant) => variant.opening)].every((value) => value % ONE === 0));

const look = z.object({
  design: z.enum(DESIGNS),
  colour: z.string().regex(/^#[0-9a-f]{6}$/i),
  letters: z.enum(["classic", "modern"]),
  awning: z.boolean(),
  logo: photo.nullable(),
  cover: photo.nullable(),
  notice: text(NOTICE_MAX),
  picks: z.array(id).max(MAX_PICKS),
  categories: z.array(text(40)).max(200),
  message: text(MESSAGE_MAX),
});

const online = z
  .object({
    slug: z.string().max(SLUG_MAX),
    live: z.boolean(),
    paused: z.boolean(),
    tagline: text(80),
    hours: text(60),
    address: text(160),
    phone,
    pickup: z.boolean(),
    delivery: z.boolean(),
    area: text(100),
    fee: money,
    freeFrom: money.nullable(),
    minimum: money,
    hidden: ids,
    look,
  })
  .partial();

const vendor = z.object({
  name: name(100),
  contact: text(80),
  phone,
  gstin: text(15),
  address: text(200),
  city: text(60),
  productIds: ids,
  termDays: z.int().min(0).max(365),
  opening: signed,
  upi: text(100),
  account: text(18),
  ifsc: text(11),
  note: text(300),
});

const pay = z
  .object({
    bank: z.object({ holder: name(80), account: z.string().regex(ACCOUNT_NUMBER), ifsc: z.string().regex(IFSC) }).nullable(),
    link: payLinkSchema.nullable(),
    online: z.object({ cash: z.boolean(), upi: z.boolean() }),
    bill: z.object({ qr: z.boolean(), bank: z.boolean() }),
  })
  .partial();

const payAccount = z
  .object({ name: name(60), upi: z.union([z.literal(""), z.string().regex(UPI_ID)]), photo: photo.nullable(), shopIds: ids })
  .refine((account) => Boolean(account.upi || account.photo));

/* Checks that the rules in lib/inventory leave to the screen */

const fail = (error: ErrorCode, variantId?: string): Outcome => ({ ok: false, error, variantId });
const knowsShops = (state: State, shopIds: string[]) => shopIds.every((shopId) => state.shops.some((shop) => shop.id === shopId));

/** Only known goods, and goods sold by the piece never move in parts. Null when all is well. */
function wrongLine(state: State, list: { variantId: string; quantity: number; free?: number }[]): Outcome | null {
  for (const line of list) {
    const unit = findVariant(state.products, line.variantId)?.product.unit;
    if (!unit) return fail("unknown", line.variantId);
    if (!allowsDecimals(unit) && (line.quantity % ONE || (line.free ?? 0) % ONE)) return fail("wholeOnly", line.variantId);
  }
  return null;
}

/* The changes */

export const commands = {
  /* Selling */
  sell: command({
    input: z.object({ shopId: id, lines, discount: money, paid: z.object({ cash: money, upi: money }), customerId: id.nullable() }),
    focus: ({ customerId }) => ({ customer: customerId }),
    run: (state, input, actor) => wrongLine(state, input.lines) ?? sell(state, input, actor),
  }),
  returnSale: command({
    input: z.object({ saleId: id, lines, cancel: z.boolean(), restock: z.boolean(), mode: payment, reason }),
    focus: ({ saleId }) => ({ sale: saleId }),
    run: returnSale,
  }),

  /* Products and stock */
  saveProduct: command({
    input: z.object({ productId: id.optional(), shopId: id, product }),
    photos: (input) => input.product.photos.map((url) => ["product", url]),
    run(state, { productId, shopId, product: next }, actor) {
      if (!knowsShops(state, [shopId])) return fail("unknown");
      // An option with history is never taken away, and one product can never take another's.
      const old = new Set(state.products.find((item) => item.id === productId)?.variants.map((variant) => variant.id));
      const kept = next.variants.flatMap((variant) => variant.id ?? []);
      if (kept.length !== old.size || new Set(kept).size !== old.size || kept.some((variantId) => !old.has(variantId))) return fail("unknown");
      return saveProduct(state, next, shopId, actor, productId);
    },
  }),
  recordStock: command({
    input: z.object({ variantId: id, shopId: id, kind: z.enum(STOCK_KINDS), quantity, reason: name(120) }),
    run: (state, input, actor) => wrongLine(state, [input]) ?? recordStock(state, input, actor),
  }),
  sendTransfer: command({ needs: () => "transfers", input: z.object({ fromId: id, toId: id, note: text(200), lines }), run: sendTransfer }),
  receiveTransfer: command({
    input: z.object({ transferId: id, received: z.record(id, quantity), loss: z.enum(LOSSES).nullable(), reason: text(200) }),
    focus: ({ transferId }) => ({ transfer: transferId }),
    run: (state, { transferId, ...input }, actor) => receiveTransfer(state, transferId, input, actor),
  }),
  cancelTransfer: command({
    input: z.object({ transferId: id, reason }),
    focus: ({ transferId }) => ({ transfer: transferId }),
    run: (state, input, actor) => cancelTransfer(state, input.transferId, input.reason, actor),
  }),

  /* Shops and people */
  addShop: command({ input: z.object({ name: text(60).min(2), city: text(60).min(2) }), run: addShop }),
  renameShop: command({ input: z.object({ shopId: id, name: text(60).min(2), city: text(60).min(2) }), run: (state, { shopId, ...shop }) => renameShop(state, shopId, shop) }),
  deleteShop: command({ input: z.object({ shopId: id }), focus: () => ({ all: true }), run: (state, { shopId }, actor) => deleteShop(state, shopId, actor) }),
  saveStaff: command({
    input: z.object({ memberId: id.optional(), name: name(80), phone, role: z.enum(["manager", "staff"]), shopIds: ids.min(1), seesCost: z.boolean() }),
    run(state, { memberId, ...member }) {
      if (!knowsShops(state, member.shopIds) || (memberId && !state.members.some((item) => item.id === memberId && item.role !== "owner"))) return fail("unknown");
      return saveMember(state, member, memberId);
    },
  }),

  /* Customers who pay later */
  saveCustomer: command({
    input: z.object({ customerId: id.optional(), name: name(80), phone, address: text(160), note: text(200), opening: signed }),
    focus: () => ({ people: true }),
    run: (state, { customerId, ...customer }) => saveCustomer(state, customer, customerId),
  }),
  deleteCustomer: command({ input: z.object({ customerId: id }), focus: ({ customerId }) => ({ customer: customerId }), run: (state, { customerId }) => deleteCustomer(state, customerId) }),
  takePayment: command({
    input: z.object({ customerId: id, shopId: id, amount: money, mode: payment, note: text(100) }),
    focus: ({ customerId }) => ({ customer: customerId }),
    run: takePayment,
  }),
  cancelTaken: command({
    input: z.object({ paymentId: id, reason }),
    focus: ({ paymentId }) => ({ taken: paymentId }),
    run: (state, input, actor) => cancelTaken(state, input.paymentId, input.reason, actor),
  }),

  /* Buying from vendors */
  saveVendor: command({ needs: () => "vendors",
    input: z.object({ vendorId: id.optional(), vendor }),
    focus: () => ({ buying: true }),
    run: (state, { vendorId, vendor: next }) => (vendorId && !state.vendors.some((item) => item.id === vendorId) ? fail("unknown") : saveVendor(state, next, vendorId)),
  }),
  saveOrder: command({ needs: () => "vendors",
    input: z.object({ orderId: id.optional(), vendorId: id, shopId: id, expected: date.nullable(), note: text(300), lines: z.array(z.object({ variantId: id, quantity, rate: money.nullable() })).max(MOST_LINES) }),
    focus: () => ({ buying: true }),
    run: (state, { orderId, ...order }, actor) => wrongLine(state, order.lines) ?? saveOrder(state, order, actor, orderId),
  }),
  moveOrder: command({ needs: () => "vendors",
    input: z.object({ orderId: id, stage: z.enum(["ordered", "closed", "cancelled"]), reason }),
    focus: () => ({ buying: true }),
    run: (state, input) => moveOrder(state, input.orderId, input.stage, input.reason),
  }),
  saveBill: command({ needs: () => "vendors",
    input: z.object({
      kind: z.enum(["bill", "return"]),
      number: text(40),
      vendorId: id,
      shopId: id,
      orderId: id.nullable(),
      date,
      due: date,
      gstMode: z.enum(GST_MODES),
      charges: money,
      discount: money,
      photo: photo.optional(),
      note: text(300),
      lines: z.array(z.object({ variantId: id, quantity, free: quantity, rate: money, discount: z.int().min(0).max(10_000), gst: z.int().min(0).max(100) })).max(MOST_LINES),
      amount: money,
      round: z.boolean(),
      updateCost: z.boolean(),
      /** Money given to the vendor at once. It is saved together with the bill. */
      paid: money,
      payMode: z.enum(PAY_MODES),
    }),
    focus: () => ({ buying: true }),
    photos: (input) => [["bill", input.photo]],
    run(state, { paid, payMode, ...bill }, actor) {
      if (bill.orderId && !state.orders.some((order) => order.id === bill.orderId && order.vendorId === bill.vendorId)) return fail("unknown");
      const saved = wrongLine(state, bill.lines) ?? saveBill(state, bill, actor);
      if (!saved.ok || bill.kind === "return" || paid === 0) return saved;
      const given = payVendor(saved.state, { vendorId: bill.vendorId, billId: saved.id, amount: paid, mode: payMode, date: bill.date, reference: "" }, actor);
      return given.ok ? { ...given, id: saved.id } : given;
    },
  }),
  cancelBill: command({ needs: () => "vendors", input: z.object({ billId: id, reason }), focus: () => ({ buying: true }), run: (state, input, actor) => cancelBill(state, input.billId, input.reason, actor) }),
  payVendor: command({ needs: () => "vendors",
    input: z.object({ vendorId: id, billId: id.nullable(), amount: money, mode: z.enum(PAY_MODES), date, reference: text(60) }),
    focus: () => ({ buying: true }),
    run: (state, input, actor) => (input.billId && !state.bills.some((bill) => bill.id === input.billId && bill.vendorId === input.vendorId) ? fail("unknown") : payVendor(state, input, actor)),
  }),
  cancelPayment: command({ needs: () => "vendors", input: z.object({ paymentId: id, reason }), focus: () => ({ buying: true }), run: (state, input, actor) => cancelPayment(state, input.paymentId, input.reason, actor) }),

  /* Online shop */
  saveOnline: command({ needs: ({ change }) => (change.look ? "design" : null),
    input: z.object({ shopId: id, change: online }),
    photos: ({ change }) => [
      ["logo", change.look?.logo],
      ["cover", change.look?.cover],
    ],
    run: (state, { shopId, change }) => saveOnline(state, shopId, change),
  }),
  moveWebOrder: command({
    input: z.object({ orderId: id, to: z.enum(["accepted", "packed", "ready", "rejected", "cancelled"]), reason }),
    focus: ({ orderId }) => ({ webOrder: orderId }),
    run: (state, input, actor) => moveWebOrder(state, input.orderId, input.to, actor, input.reason),
  }),
  /** The money for an online order came. With `complete`, the goods are given too. `payment` is null when it was paid before. */
  takeOrderMoney: command({
    input: z.object({ orderId: id, payment: payment.nullable(), complete: z.boolean() }),
    focus: ({ orderId }) => ({ webOrder: orderId }),
    run(state, { orderId, payment: way, complete }, actor) {
      const paid: Outcome = way ? payWebOrder(state, orderId, way) : { ok: true, id: orderId, state };
      return paid.ok && complete ? moveWebOrder(paid.state, orderId, "completed", actor) : paid;
    },
  }),

  /* Settings */
  savePay: command({ input: pay, run: savePay }),
  saveTimeZone: command({
    input: z.object({ timeZone: z.string().max(64).refine(isTimeZone) }),
    run: (state, { timeZone }) => ({ ok: true, id: "timeZone", state: { ...state, timeZone } }),
  }),
  savePayAccount: command({
    input: z.object({ accountId: id.optional(), account: payAccount }),
    photos: ({ account }) => [["qr", account.photo]],
    run: (state, { accountId, account }) => (knowsShops(state, account.shopIds) ? savePayAccount(state, account, accountId) : fail("unknown")),
  }),
  removePayAccount: command({ input: z.object({ accountId: id }), run: (state, { accountId }) => removePayAccount(state, accountId) }),
  putPayAccountFirst: command({ input: z.object({ accountId: id }), run: (state, { accountId }) => putPayAccountFirst(state, accountId) }),
};

export type CommandName = keyof typeof commands;
export type CommandInput<Name extends CommandName> = z.input<(typeof commands)[Name]["input"]>;
export const isCommand = (value: string): value is CommandName => Object.hasOwn(commands, value);

const MOST_IN_CART = 100;

/** Sent by a customer from a shop's page, not by the owner, so it is not in the list above. */
export const placeOrder = command({
  input: z
    .object({
      shopId: id,
      way: z.enum(["pickup", "delivery"]),
      name: name(80),
      phone: phone.min(1),
      address: text(200),
      note: text(200),
      payment,
      cart: z.record(id, quantity).refine((cart) => Object.keys(cart).length <= MOST_IN_CART),
    })
    .refine(({ way, address }) => way === "pickup" || address.length >= 8),
  run: (state, input, { at }) => placeWebOrder(state, input, at),
});
