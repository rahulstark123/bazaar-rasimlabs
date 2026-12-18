import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyChanges } from "@/lib/business/changes";
import { commands, placeOrder, type Command, type CommandInput, type CommandName } from "@/lib/business/commands";
import { indexStock, newAbout, type State } from "@/lib/inventory/model";
import { newLook } from "@/lib/online/look";

vi.mock("server-only", () => ({}));

/** Runs on the real database with two businesses of its own, which are removed at the end: npm run test:db */
const on = import.meta.env.MODE === "db";
const units = (count: number) => count * 1000;

describe.skipIf(!on)("the business tables", () => {
  let server: typeof import("@/lib/server/business");
  let db: (typeof import("@/lib/server/db"))["db"];
  let wid = 0;
  let other = 0;
  /** What the owner's screen would show: it starts empty and only gets the changes. */
  let screen: State;
  let version = 0;

  const makeBusiness = async (name: string) => {
    const made = await db.workspace.create({ data: { name, nextId: 2, members: { create: { userId: crypto.randomUUID(), name: "Test Owner", email: `${crypto.randomUUID()}@bazaar.test` } } } });
    await db.shop.create({ data: { wid: made.wid, id: "h1", name, type: "kirana", city: "Pune", slug: "test-shop", code: `t${Math.random().toString(36).slice(2, 6).replace(/[01ilo]/g, "x").padEnd(4, "x")}2` } });
    return made.wid;
  };

  async function send(command: Command, raw: unknown, key = crypto.randomUUID()) {
    return server.runCommand(wid, "Test Owner", command, command.input.parse(raw), key);
  }
  /** Makes a change, then checks that the screen and the tables say the same. */
  async function run<Name extends CommandName>(name: Name, input: CommandInput<Name>) {
    const reply = await send(commands[name] as Command, input);
    if (!reply.ok) throw new Error(`${name}: ${reply.error}`);
    expect(reply.version).toBe(++version);
    const saved = await server.readBusiness(wid);
    screen = reply.changes ? applyChanges(screen, reply.changes) : saved.state;
    expect(byId(saved.state)).toEqual(byId(screen));
    expect(saved.version).toBe(version);
    return reply.id;
  }
  async function refuse<Name extends CommandName>(name: Name, input: CommandInput<Name>) {
    const before = await server.readBusiness(wid);
    const reply = await send(commands[name] as Command, input);
    expect(reply.ok).toBe(false);
    expect(await server.readBusiness(wid)).toEqual(before);
    return reply.ok ? "" : reply.error;
  }
  /** Rows made together can come in another order. JSON drops what is undefined, which is null in the tables. */
  const byId = (state: State) =>
    JSON.parse(
      JSON.stringify(
        Object.fromEntries(Object.entries(state).map(([name, value]) => [name, Array.isArray(value) ? [...value].sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)).map((row) => ({ ...row, ...("gstMode" in row && { photo: row.photo ?? null }) })) : value])),
      ),
    );
  const stockOf = (variantId: string, shopId = "h1") => indexStock(screen.entries).get(`${variantId}/${shopId}`) ?? 0;
  const variant = { label: "", sku: "", barcode: "", mrp: null, price: 5000, cost: 3000, opening: units(10) };
  const product = { name: "Test soap", category: "Soap", brand: "", unit: "piece" as const, gst: 18, hsn: "", photos: [], about: newAbout(), lowAt: units(2), batch: "", expiry: "2027-03-31", variants: [variant] };
  const vendor = { name: "Test Traders", contact: "", phone: "", gstin: "", address: "", city: "", productIds: [] as string[], termDays: 15, opening: -5000, upi: "", account: "", ifsc: "", note: "" };
  let soap = "";
  let rice = "";

  beforeAll(async () => {
    config({ path: ".env.local", quiet: true });
    server = await import("@/lib/server/business");
    ({ db } = await import("@/lib/server/db"));
    wid = await makeBusiness("Test One");
    other = await makeBusiness("Test Two");
    await db.workspace.update({ where: { wid }, data: { plan: "max", planStores: 2, planUntil: new Date(Date.now() + 86_400_000) } });
    ({ state: screen, version } = await server.readBusiness(wid));
  });
  afterAll(async () => {
    await db.workspace.deleteMany({ where: { wid: { in: [wid, other] } } });
    await db.$disconnect();
  });

  it("starts empty with the first shop", () => {
    expect(screen).toMatchObject({ products: [], sales: [], plan: "max", planStores: 2, shops: [{ id: "h1", online: { live: false, look: newLook() } }], members: [{ role: "owner", name: "Test Owner" }] });
  });

  it("keeps products, options and opening stock", async () => {
    await run("saveProduct", { shopId: "h1", product });
    soap = screen.products[0].variants[0].id;
    expect(stockOf(soap)).toBe(units(10));
    await run("saveProduct", { shopId: "h1", product: { ...product, name: "Rice", unit: "kg", expiry: null, variants: [{ ...variant, label: "Basmati", opening: 2500 }, { ...variant, label: "Sona", price: 4000, opening: 0 }] } });
    rice = screen.products[0].variants[0].id;
    const [{ id, variants }] = screen.products;
    await run("saveProduct", { productId: id, shopId: "h1", product: { ...product, name: "Rice, loose", unit: "kg", variants: variants.map((item) => ({ ...item, opening: 0, price: item.price + 100 })) } });
    expect(screen.products.map((item) => item.name)).toEqual(["Rice, loose", "Test soap"]);
    // One product cannot take or drop an option.
    expect(await refuse("saveProduct", { productId: id, shopId: "h1", product: { ...product, variants: [{ ...variant, id: soap }] } })).toBe("unknown");
    expect(await refuse("saveProduct", { productId: id, shopId: "h1", product })).toBe("unknown");
    expect(await refuse("saveProduct", { shopId: "h1", product: { ...product, photos: ["https://example.com/photo.webp"] } })).toBe("unknown");
  });

  it("sells for cash and on credit, and never more than there is", async () => {
    await run("saveCustomer", { name: "Test Buyer", phone: "+919000000001", address: "", note: "", opening: 10_000 });
    const [customer] = screen.customers;
    await run("sell", { shopId: "h1", lines: [{ variantId: soap, quantity: units(2) }], discount: 500, paid: { cash: 9500, upi: 0 }, customerId: null });
    await run("sell", { shopId: "h1", lines: [{ variantId: soap, quantity: units(1) }, { variantId: rice, quantity: 1500 }], discount: 0, paid: { cash: 2000, upi: 0 }, customerId: customer.id });
    expect(screen.sales.map((sale) => sale.number)).toEqual(["S-102", "S-101"]);
    expect(stockOf(soap)).toBe(units(7));
    expect(await refuse("sell", { shopId: "h1", lines: [{ variantId: soap, quantity: units(8) }], discount: 0, paid: { cash: 40_000, upi: 0 }, customerId: null })).toBe("notEnough");
    expect(await refuse("sell", { shopId: "h1", lines: [{ variantId: soap, quantity: 500 }], discount: 0, paid: { cash: 2500, upi: 0 }, customerId: null })).toBe("wholeOnly");
    expect(await refuse("saveCustomer", { name: "Again", phone: "+919000000001", address: "", note: "", opening: 0 })).toBe("customerTwice");

    await run("takePayment", { customerId: customer.id, shopId: "h1", amount: 3000, mode: "upi", note: "" });
    await run("cancelTaken", { paymentId: screen.customerPayments[0].id, reason: "Wrong" });
    await run("returnSale", { saleId: screen.sales[0].id, lines: [{ variantId: soap, quantity: units(1) }], cancel: false, restock: true, mode: "cash", reason: "" });
    await run("returnSale", { saleId: screen.sales[2].id, lines: [], cancel: true, restock: false, mode: "cash", reason: "Mistake" });
    expect(screen.sales.map((sale) => sale.number)).toEqual(["R-102", "R-101", "S-102", "S-101"]);
    expect(stockOf(soap)).toBe(units(8));
    await run("deleteCustomer", { customerId: customer.id });
    expect(screen.sales.every((sale) => sale.customerId === null)).toBe(true);
  });

  it("sells the last pieces only once when two phones sell together", async () => {
    const left = stockOf(soap);
    const sale = { shopId: "h1", lines: [{ variantId: soap, quantity: left }], discount: 0, paid: { cash: (left / 1000) * 5000, upi: 0 }, customerId: null };
    const replies = await Promise.all([send(commands.sell as Command, sale), send(commands.sell as Command, sale), send(commands.sell as Command, sale)]);
    expect(replies.filter((reply) => reply.ok)).toHaveLength(1);
    ({ state: screen, version } = await server.readBusiness(wid));
    expect(stockOf(soap)).toBe(0);
    await run("recordStock", { variantId: soap, shopId: "h1", kind: "in", quantity: units(20), reason: "New goods" });
  });

  it("saves a change once when it is sent again", async () => {
    const key = crypto.randomUUID();
    const input = { variantId: soap, shopId: "h1", kind: "in", quantity: units(5), reason: "New goods" };
    const first = await send(commands.recordStock as Command, input, key);
    const again = await send(commands.recordStock as Command, input, key);
    expect(again).toMatchObject({ ok: true, changes: null, id: first.ok && first.id });
    ({ state: screen, version } = await server.readBusiness(wid));
    expect(stockOf(soap)).toBe(units(25));
  });

  it("buys from vendors", async () => {
    const vendorId = await run("saveVendor", { vendor });
    expect(await refuse("saveVendor", { vendor })).toBe("vendorTwice");
    const orderId = await run("saveOrder", { vendorId, shopId: "h1", expected: "2026-12-30", note: "", lines: [{ variantId: soap, quantity: units(4), rate: null }] });
    await run("moveOrder", { orderId, stage: "ordered", reason: "" });
    const bill = { kind: "bill" as const, number: "T1", vendorId, shopId: "h1", orderId, date: "2026-12-17", due: "2027-01-01", gstMode: "extra" as const, charges: 0, discount: 0, note: "", amount: 0, round: true, updateCost: true, paid: 1000, payMode: "upi" as const };
    const billId = await run("saveBill", { ...bill, lines: [{ variantId: soap, quantity: units(4), free: units(1), rate: 2500, discount: 250, gst: 18 }] });
    expect(stockOf(soap)).toBe(units(30));
    expect(screen.payments).toMatchObject([{ billId, amount: 1000 }]);
    expect(await refuse("saveBill", { ...bill, lines: [{ variantId: soap, quantity: units(1), free: 0, rate: 2500, discount: 0, gst: 18 }] })).toBe("billTwice");
    await run("payVendor", { vendorId, billId, amount: 500, mode: "cash", date: "2026-12-17", reference: "" });
    await run("cancelPayment", { paymentId: screen.payments[0].id, reason: "Wrong" });
    await run("cancelBill", { billId, reason: "Wrong" });
    expect(stockOf(soap)).toBe(units(25));
  });

  it("takes an online order from the page to the sale", async () => {
    const online = { ...screen.shops[0].online };
    await run("saveOnline", { shopId: "h1", change: { live: true, tagline: "Open till late", look: { ...online.look, notice: "Offer" } } });
    const order = { shopId: "h1", way: "pickup", name: "Test Guest", phone: "+919000000002", address: "", note: "", payment: "upi", cart: { [soap]: units(3) } };
    const placed = await send(placeOrder as Command, order);
    if (!placed.ok) throw new Error(placed.error);
    ({ state: screen, version } = await server.readBusiness(wid));
    expect(screen.webOrders).toMatchObject([{ number: "B-101", total: 15_000, status: "new" }]);
    // The goods are kept aside.
    expect(await refuse("sell", { shopId: "h1", lines: [{ variantId: soap, quantity: units(23) }], discount: 0, paid: { cash: 115_000, upi: 0 }, customerId: null })).toBe("notEnough");
    await run("moveWebOrder", { orderId: placed.id, to: "accepted", reason: "" });
    await run("takeOrderMoney", { orderId: placed.id, payment: "cash", complete: true });
    expect(await refuse("moveWebOrder", { orderId: placed.id, to: "ready", reason: "" })).toBe("orderMoved");
    expect(screen.sales[0]).toMatchObject({ number: "B-101", orderId: placed.id });
    const next = await send(placeOrder as Command, order);
    ({ state: screen, version } = await server.readBusiness(wid));
    expect(next.ok && screen.webOrders[0].number).toBe("B-102");
    await run("moveWebOrder", { orderId: screen.webOrders[0].id, to: "rejected", reason: "No stock" });
  });

  it("moves goods between shops, then removes a shop with its data", async () => {
    const second = await run("addShop", { name: "Second shop", city: "Nashik" });
    await run("renameShop", { shopId: second, name: "Station shop", city: "Nashik" });
    await run("saveStaff", { name: "Test Helper", phone: "+919000000003", role: "staff", shopIds: ["h1", second], seesCost: false });
    await run("sendTransfer", { fromId: "h1", toId: second, note: "", lines: [{ variantId: soap, quantity: units(6) }] });
    await run("receiveTransfer", { transferId: screen.transfers[0].id, received: { [soap]: units(5) }, loss: "lost", reason: "Broken" });
    expect(stockOf(soap, second)).toBe(units(5));
    await run("sendTransfer", { fromId: "h1", toId: second, note: "", lines: [{ variantId: soap, quantity: units(2) }] });
    expect(screen.transfers.map((item) => item.number)).toEqual(["T-102", "T-101"]);
    const stock = stockOf(soap);
    await run("deleteShop", { shopId: second });
    expect(stockOf(soap)).toBe(stock + units(2));
    expect(screen).toMatchObject({ transfers: [], shops: [{ id: "h1" }], members: [{}, { shopIds: ["h1"] }] });
    expect(await db.stockEntry.count({ where: { wid, shopId: second } })).toBe(0);
    expect(await refuse("deleteShop", { shopId: "h1" })).toBe("lastShop");
  });

  it("has room only for what the plan allows", async () => {
    await run("addShop", { name: "Second again", city: "Pune" });
    expect(await refuse("addShop", { name: "Third", city: "Pune" })).toBe("planStores");
    // A plan that has ended keeps everything, but nothing can be added.
    await db.workspace.update({ where: { wid }, data: { planUntil: new Date(Date.now() - 1000) } });
    screen = (await server.readBusiness(wid)).state;
    expect(await refuse("saveVendor", { vendor: { ...vendor, name: "Locked vendor" } })).toBe("planFeature");
    expect(await refuse("saveOnline", { shopId: "h1", change: { look: { ...newLook(), colour: "#123456" } } })).toBe("planFeature");
    // What is free still works on the Free plan.
    await run("saveOnline", { shopId: "h1", change: { paused: true } });
    expect(await refuse("saveStaff", { name: "Test Staff", phone: "+919000000003", role: "staff", shopIds: ["h1"], seesCost: false })).toBe("planStaff");
    await run("deleteShop", { shopId: screen.shops[1].id });
    expect(await refuse("addShop", { name: "Second again", city: "Pune" })).toBe("planStores");
  });

  it("keeps payment settings", async () => {
    await run("savePayAccount", { account: { name: "Test", upi: "test@upi", photo: null, shopIds: [] } });
    await run("savePayAccount", { account: { name: "Two", upi: "two@upi", photo: null, shopIds: ["h1"] } });
    await run("putPayAccountFirst", { accountId: screen.pay.accounts[1].id });
    expect(screen.pay.accounts.map((account) => account.name)).toEqual(["Two", "Test"]);
    await run("removePayAccount", { accountId: screen.pay.accounts[0].id });
    await run("savePay", { bank: { holder: "Test", account: "123456789", ifsc: "ABCD0123456" }, online: { cash: true, upi: false } });
    expect(await refuse("savePay", { online: { cash: false, upi: false } })).toBe("noPayWay");
  });

  it("never shows or changes another business", async () => {
    const { state } = await server.readBusiness(other);
    expect(state).toMatchObject({ products: [], sales: [], entries: [], customers: [], vendors: [], webOrders: [], pay: { accounts: [], bank: null }, plan: "free", shops: [{ id: "h1", name: "Test Two" }] });
    const reply = await server.runCommand(other, "Someone", commands.recordStock, { variantId: soap, shopId: "h1", kind: "in", quantity: 1000, reason: "Mine now" }, crypto.randomUUID());
    expect(reply).toMatchObject({ ok: false, error: "unknown" });
  });
});
