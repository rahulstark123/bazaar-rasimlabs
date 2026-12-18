import type { Good } from "@/components/goods";
import {
  newAbout,
  type About,
  addShop, emptyState, recordStock, saveMember, saveProduct, sell,
  type Outcome, type Payment, type ProductInput, type State, type StockKind,
} from "@/lib/inventory/model";
import { saveCustomer, takePayment } from "@/lib/inventory/customers";
import { gstinCheck } from "@/lib/gstin";
import { moveOrder, payVendor, saveBill, saveOrder, saveVendor, dueDate, type BillInput, type Vendor } from "@/lib/inventory/purchases";
import { COLOURS, newLook } from "@/lib/online/look";
import { saveOnline } from "@/lib/online/shop";
import { moveWebOrder, payWebOrder, placeWebOrder, type WebOrder, type WebStatus } from "@/lib/online/orders";
import { HISTORY_DAYS, pastSales, soldBefore } from "@/lib/inventory/sample-history";
import { savePayAccount } from "@/lib/payments";
import { receiveTransfer, sendTransfer } from "@/lib/inventory/transfers";
import { ONE, type Unit } from "@/lib/inventory/quantity";
import { daysAgoKey } from "@/lib/inventory/time";

/** Made-up sample business, for the tests only. Nobody sees it in the app. Built with the real rules, so its stock always matches its entries. */
export const SAMPLE_OWNER = "Asha Sharma";

type Row = [name: string, good: Good | undefined, category: string, unit: Unit, gst: number, lowAt: number, variants: [label: string, price: number, cost: number, main: number, station: number][], extra?: Partial<ProductInput>];

const ROWS: Row[] = [
  ["Basmati rice", "rice", "Grains", "kg", 5, 10, [["", 11000, 9200, 45, 22.5]], { brand: "Loose" }],
  ["Toor dal", undefined, "Grains", "kg", 5, 5, [["", 16000, 13800, 12, 8]], { brand: "Loose" }],
  ["Mustard oil, 1 L", "oil", "Oil", "piece", 5, 6, [["", 18500, 16400, 18, 9]], { hsn: "1514" }],
  ["Bath soap, pack of 4", "soap", "Personal care", "piece", 5, 8, [["", 14000, 11500, 36, 20]]],
  ["Mixed pickle, 400 g", "jar", "Packed food", "piece", 5, 5, [["", 12500, 9800, 15, 10]], { batch: "P-207", expiry: daysAgoKey(-160) }],
  ["Bread, 400 g", undefined, "Packed food", "piece", 0, 5, [["", 4500, 3800, 14, 11]], { batch: "B-14", expiry: daysAgoKey(-2) }],
  ["Notebook, 200 pages", "notebook", "Stationery", "piece", 0, 15, [["", 6000, 4400, 64, 40]]],
  ["Water bottle", "bottle", "Home", "piece", 18, 4, [["Blue", 34900, 26000, 8, 5], ["Green", 34900, 26000, 6, 3]]],
  ["LED bulb, 9 W", "bulb", "Electrical", "piece", 18, 6, [["", 9900, 7000, 12, 19]], { hsn: "8539" }],
  ["Cotton shirt", "shirt", "Clothing", "piece", 5, 2, [["M", 89900, 62000, 5, 4], ["L", 89900, 62000, 6, 3], ["XL", 94900, 65000, 3, 2]]],
];

const ABOUT: Record<string, Partial<About>> = {
  "Basmati rice": { food: "veg", searchWords: "chawal", description: "Long grain rice for pulao, biryani and everyday meals. Sold loose, so take as much as you need.", facts: [{ label: "Grain", value: "Long" }, { label: "How to keep", value: "In a dry, closed box" }] },
  "Mixed pickle, 400 g": { food: "veg", searchWords: "achar", facts: [{ label: "Weight", value: "400 g" }, { label: "How to keep", value: "Use a dry spoon" }] },
  "Water bottle": { searchWords: "botal flask", description: "A steel bottle for school, office and travel.", facts: [{ label: "Material", value: "Steel" }, { label: "Size", value: "750 ml" }] },
  "LED bulb, 9 W": { searchWords: "light", facts: [{ label: "Power", value: "9 W" }, { label: "Light", value: "White" }, { label: "Holder", value: "B22, the usual pin type" }] },
  "Cotton shirt": { tag: "new", searchWords: "kameez", description: "A light printed shirt with full buttons and half sleeves.", facts: [{ label: "Material", value: "Cotton" }, { label: "Washing", value: "Cold water, dry in shade" }] },
};

export function createSampleState(now = Date.now()): State {
  let state: State = { ...emptyState, plan: "pro", planStores: 3, planUntil: new Date(now + 20 * 86_400_000).toISOString() };
  let lastId = "";
  const keep = (outcome: Outcome) => {
    if (!outcome.ok) throw new Error(`Sample data breaks a stock rule: ${outcome.error}`);
    state = outcome.state;
    lastId = outcome.id;
    return lastId;
  };
  const ago = (days: number, minutes = 0) => new Date(now - days * 86_400_000 - minutes * 60_000).toISOString();
  const units = (value: number) => Math.round(value * ONE);

  const main = keep(addShop(state, { name: "Main Market", city: "Patna" }));
  const station = keep(addShop(state, { name: "Station Road", city: "Patna" }));
  const page = { live: true, hours: "9 am to 9 pm, every day", pickup: true, delivery: true };
  keep(saveOnline(state, main, { ...page, slug: "sharma-general-store", tagline: "Everything for your home", address: "Main Market, Patna", area: "Main Market and nearby, up to 3 km", fee: 3000, freeFrom: 50000, minimum: 15000 }));
  keep(saveOnline(state, station, { ...page, slug: "sharma-station-road", tagline: "Right next to the station", address: "Station Road, Patna", delivery: false, look: { ...newLook(), colour: COLOURS.leaf } }));
  const member = (name: string, phone: string, role: "owner" | "manager" | "staff", shopIds: string[], seesCost: boolean) =>
    keep(saveMember(state, { name, phone, role, shopIds, seesCost }));
  member(SAMPLE_OWNER, "+919000000001", "owner", [main, station], true);
  member("Imran Ali", "+919000000002", "manager", [station], true);
  member("Pooja Kumari", "+919000000003", "staff", [main], false);

  const past = pastSales(now);
  const before = soldBefore(past);
  const spare = (shop: string, key: string) => before.get(`${shop}/${key}`) ?? 0;
  const variants = new Map<string, string>();
  for (const [name, good, category, unit, gst, lowAt, list, extra] of [...ROWS].reverse()) {
    const input: ProductInput = {
      name, good, category, unit, gst, lowAt: units(lowAt), brand: "", hsn: "", batch: "", expiry: null, photos: [], ...extra, about: { ...newAbout(), ...ABOUT[name] },
      variants: list.map(([label, price, cost, quantity]) => ({ label, price, cost, mrp: null, sku: "", barcode: "", opening: units(quantity + spare("main", `${name}/${label}`)) })),
    };
    const id = keep(saveProduct(state, input, main, { by: SAMPLE_OWNER, at: ago(HISTORY_DAYS + 2, 90) }));
    const product = state.products.find((item) => item.id === id)!;
    product.variants.forEach((variant, position) => {
      variants.set(`${name}/${variant.label}`, variant.id);
      keep(recordStock(state, { variantId: variant.id, shopId: station, kind: "in", quantity: units(list[position][4] + spare("station", `${name}/${variant.label}`)), reason: "First stock" }, { by: "Imran Ali", at: ago(HISTORY_DAYS + 2, 30) }));
    });
  }
  const v = (name: string, label = "") => variants.get(`${name}/${label}`)!;
  const move = (at: string, by: string, shopId: string, kind: StockKind, variantId: string, quantity: number, reason: string) =>
    keep(recordStock(state, { variantId, shopId, kind, quantity: units(quantity), reason }, { at, by }));
  const bill = (at: string, shopId: string, payment: Payment, ...lines: [string, number][]) =>
    keep(sell(state, { shopId, paid: payment, lines: lines.map(([variantId, quantity]) => ({ variantId, quantity: units(quantity) })) }, { at, by: shopId === main ? "Pooja Kumari" : "Imran Ali" }));
  for (const { at, shop, payment, goods, online } of past) {
    const lines = goods.map(([key, quantity]): [string, number] => [variants.get(key)!, quantity]);
    if (!online) {
      bill(at, shop === "main" ? main : station, payment, ...lines);
      continue;
    }
    const later = (minutes: number) => ({ at: new Date(Date.parse(at) + minutes * 60_000).toISOString(), by: "Pooja Kumari" });
    const customer = { name: `Sample customer ${online.customer + 1}`, phone: `+9190000001${String(online.customer).padStart(2, "0")}` };
    const id = keep(placeWebOrder(state, { ...customer, shopId: main, way: "pickup", address: "", note: "", payment, cart: Object.fromEntries(lines.map(([variantId, quantity]) => [variantId, units(quantity)])) }, at));
    if (online.rejected) {
      keep(moveWebOrder(state, id, "rejected", later(online.wait), online.rejected));
      continue;
    }
    keep(moveWebOrder(state, id, "accepted", later(online.wait)));
    keep(payWebOrder(state, id, payment));
    keep(moveWebOrder(state, id, "completed", later(online.wait + 25)));
  }


  const productId = (name: string) => state.products.find((product) => product.name === name)!.id;
  const vendor = (details: Pick<Vendor, "name" | "city" | "termDays"> & Partial<Vendor>, ...products: string[]) =>
    keep(saveVendor(state, { contact: "", phone: "", gstin: "", address: "", opening: 0, upi: "", account: "", ifsc: "", note: "", productIds: products.map(productId), ...details }));
  // Made-up GSTINs: the PAN part is not a real one.
  const gstin = (first14: string) => first14 + gstinCheck(first14);
  const gupta = vendor({ name: "Gupta Traders", contact: "Manoj Gupta", phone: "+919000000011", gstin: gstin("10AAAAA0000A1Z"), city: "Patna", address: "Maroofganj Mandi", termDays: 15, opening: 450000, upi: "guptatraders@example", note: "Delivers on Tuesday and Friday." }, "Basmati rice", "Toor dal", "Mustard oil, 1 L");
  const textiles = vendor({ name: "Howrah Textiles", contact: "Rina Das", phone: "+919000000012", gstin: gstin("19BBBBB0000B1Z"), city: "Howrah", termDays: 30 }, "Cotton shirt");
  const bright = vendor({ name: "Bright Electricals", phone: "+919000000013", city: "Patna", termDays: 7 }, "LED bulb, 9 W", "Water bottle");
  const bakery = vendor({ name: "Raju Bakery", phone: "+919000000014", city: "Patna", termDays: 0 }, "Bread, 400 g");

  type Goods = [variantId: string, quantity: number, rate: number, gst: number, discount?: number];
  const bought = (days: number, vendorId: string, shopId: string, number: string, goods: Goods[], gstMode: BillInput["gstMode"], amount = 0) => {
    const date = daysAgoKey(days, now);
    const lines = goods.map(([variantId, quantity, rate, gst, discount = 0]) => ({ variantId, quantity: units(quantity), free: 0, rate, gst, discount }));
    const due = dueDate(date, state.vendors.find((item) => item.id === vendorId));
    return keep(saveBill(state, { kind: "bill", number, vendorId, shopId, orderId: null, date, due, gstMode, lines, amount, charges: 0, discount: 0, round: true, updateCost: true, note: "" }, { at: ago(days, 200), by: SAMPLE_OWNER }));
  };
  const paid = (days: number, vendorId: string, amount: number, mode: "cash" | "upi") => keep(payVendor(state, { vendorId, billId: null, amount, mode, date: daysAgoKey(days, now), reference: "" }, { at: ago(days, 190), by: SAMPLE_OWNER }));

  bought(22, gupta, main, "GT-118", [], "extra", 624000);
  paid(10, gupta, 800000, "upi");
  bought(5, bright, main, "", [], "none", 315000);
  bought(5, textiles, main, "HT/2041", [[v("Cotton shirt", "M"), 4, 59000, 5, 250], [v("Cotton shirt", "L"), 4, 59000, 5, 250]], "extra");
  const ramesh = keep(saveCustomer(state, { name: "Ramesh Yadav", phone: "+919000000031", address: "Tea stall near the school", note: "", opening: 60000 }));
  const kavita = keep(saveCustomer(state, { name: "Kavita Devi", phone: "+919000000032", address: "Lane 5", note: "Pays on the 1st", opening: 0 }));
  keep(saveCustomer(state, { name: "Sunil Hotel", phone: "+919000000033", address: "Behind the bus stand", note: "", opening: 0 }));
  /** A sale with a discount, two ways of paying or credit. `cash` and `upi` are what came at once. */
  const special = (at: string, customerId: string | null, discount: number, cash: number, upi: number, ...lines: [string, number][]) =>
    keep(sell(state, { shopId: main, discount, paid: { cash, upi }, customerId, lines: lines.map(([variantId, quantity]) => ({ variantId, quantity: units(quantity) })) }, { at, by: "Pooja Kumari" }));
  special(ago(4), ramesh, 0, 66000, 0, [v("Mustard oil, 1 L"), 6], [v("Basmati rice"), 5]);
  bill(ago(3), station, "upi", [v("Cotton shirt", "M"), 1], [v("Notebook, 200 pages"), 10]);
  bought(2, gupta, main, "GT-131", [[v("Basmati rice"), 25, 8800, 5]], "extra");
  special(ago(2), kavita, 2100, 0, 0, [v("LED bulb, 9 W"), 4], [v("Mustard oil, 1 L"), 5]);
  keep(takePayment(state, { customerId: ramesh, shopId: main, amount: 80000, mode: "upi", note: "" }, { at: ago(1, 100), by: "Pooja Kumari" }));
  bought(1, bakery, main, "", [[v("Bread, 400 g"), 10, 3800, 0]], "none");
  paid(1, bakery, 38000, "cash");
  move(ago(1, 60), "Pooja Kumari", main, "damage", v("LED bulb, 9 W"), 1, "Broken in the box");
  const books = v("Notebook, 200 pages");
  const first = keep(sendTransfer(state, { fromId: main, toId: station, note: "With Raju, by auto", lines: [{ variantId: books, quantity: units(12) }] }, { at: ago(1, 50), by: "Pooja Kumari" }));
  keep(receiveTransfer(state, first, { received: { [books]: units(11) }, loss: "lost", reason: "One got wet" }, { at: ago(1, 25), by: "Imran Ali" }));
  bill(ago(1, 20), station, "cash", [v("Toor dal"), 4.5], [v("Bath soap, pack of 4"), 2]);
  special(ago(1), null, 0, 50000, 55800, [v("Water bottle", "Blue"), 2], [v("Notebook, 200 pages"), 6]);
  bill(ago(0, 170), main, "cash", [v("Basmati rice"), 2.5], [v("Mustard oil, 1 L"), 3]);
  bill(ago(0, 125), station, "upi", [v("Cotton shirt", "XL"), 1]);
  move(ago(0, 95), "Pooja Kumari", main, "count", v("Notebook, 200 pages"), 57, "Evening count");
  bill(ago(0, 60), main, "upi", [v("LED bulb, 9 W"), 4], [v("Bread, 400 g"), 2]);
  bill(ago(0, 12), main, "cash", [v("Toor dal"), 1.25], [v("Bath soap, pack of 4"), 1]);

  const sent = keep(saveOrder(state, { vendorId: bright, shopId: main, expected: daysAgoKey(-1, now), note: "", lines: [{ variantId: v("LED bulb, 9 W"), quantity: units(24), rate: 7000 }, { variantId: v("Water bottle", "Green"), quantity: units(6), rate: 26000 }] }, { at: ago(1, 30), by: SAMPLE_OWNER }));
  keep(moveOrder(state, sent, "ordered"));
  keep(saveOrder(state, { vendorId: gupta, shopId: main, expected: null, note: "", lines: [{ variantId: v("Mustard oil, 1 L"), quantity: units(12), rate: 16400 }] }, { at: ago(0, 40), by: SAMPLE_OWNER }));

  keep(sendTransfer(state, { fromId: main, toId: station, note: "", lines: [{ variantId: v("Bath soap, pack of 4"), quantity: units(6) }, { variantId: v("Basmati rice"), quantity: units(10) }] }, { at: ago(0, 35), by: "Pooja Kumari" }));

  const ordered = (minutes: number, customer: Partial<WebOrder> & Pick<WebOrder, "name" | "phone">, goods: [string, number][], ...steps: WebStatus[]) => {
    const details = { way: "pickup", address: "", note: "", payment: "cash", ...customer } as const;
    const cart = Object.fromEntries(goods.map(([variantId, quantity]) => [variantId, units(quantity)]));
    const id = keep(placeWebOrder(state, { ...details, shopId: main, cart }, ago(0, minutes)));
    steps.forEach((step, position) => {
      if (step === "completed") keep(payWebOrder(state, id, details.payment));
      keep(moveWebOrder(state, id, step, { at: ago(0, minutes - 4 * (position + 1)), by: "Pooja Kumari" }, step === "rejected" ? "Too far to deliver" : ""));
    });
  };
  ordered(160, { name: "Neha Singh", phone: "+919000000021", payment: "upi" }, [[v("Cotton shirt", "L"), 1]], "accepted", "packed", "ready", "completed");
  ordered(75, { name: "Arif Khan", phone: "+919000000022", way: "delivery", address: "Danapur, near the old bridge" }, [[v("Mixed pickle, 400 g"), 2]], "rejected");
  ordered(48, { name: "Sunita Devi", phone: "+919000000023", way: "delivery", address: "12, Lane 3, behind the school, Main Market", payment: "upi", note: "Please call before you come." }, [[v("Basmati rice"), 5], [v("Bath soap, pack of 4"), 1]], "accepted", "packed");
  ordered(6, { name: "Vikash Kumar", phone: "+919000000024" }, [[v("Water bottle", "Green"), 1], [v("Notebook, 200 pages"), 4]]);
  // "@sample" is not a real UPI address, so nobody can pay it by mistake.
  keep(savePayAccount(state, { name: "Sharma General Store", upi: "sharmastore@sample", photo: null, shopIds: [] }));
  return state;
}
