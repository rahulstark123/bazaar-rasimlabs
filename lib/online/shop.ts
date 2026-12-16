import { findVariant, stockIn, variantName, type Outcome, type Product, type Shop, type State, type StockIndex, type Variant } from "@/lib/inventory/model";
import { ONE, allowsDecimals, lineTotal } from "@/lib/inventory/quantity";
import { newLook, type Look } from "@/lib/online/look";
import { SLUG_MAX, isReservedSlug, isSlug, slugify } from "@/lib/slug";

/** One shop's public page. Each shop has its own address, goods and delivery rules. */
export type OnlineShop = {
  slug: string;
  /** Nobody can see the page until the owner opens it. */
  live: boolean;
  /** Customers can look but not order. */
  paused: boolean;
  tagline: string;
  hours: string;
  address: string;
  phone: string;
  pickup: boolean;
  delivery: boolean;
  area: string;
  fee: number;
  /** Delivery is free from this amount. Null when it never is. */
  freeFrom: number | null;
  /** Smallest order for delivery. */
  minimum: number;
  /** Products kept off the page. New products are shown without any extra step. */
  hidden: string[];
  look: Look;
};

/** A free address made from the shop's name, with a number added when it is taken. */
export function freeSlug(shops: Shop[], name: string): string {
  const base = slugify(name) || "shop";
  for (let count = 1; ; count++) {
    const end = count === 1 ? "" : `-${count}`;
    const slug = `${base.slice(0, SLUG_MAX - end.length).replace(/-$/, "")}${end}`;
    if (isSlug(slug) && !isReservedSlug(slug) && !shops.some((shop) => shop.online.slug === slug)) return slug;
  }
}

export const newOnlineShop = (slug: string): OnlineShop => ({
  slug, live: false, paused: false, tagline: "", hours: "", address: "", phone: "", pickup: true, delivery: false, area: "", fee: 0, freeFrom: null, minimum: 0, hidden: [], look: newLook(),
});

export function saveOnline(state: State, shopId: string, change: Partial<OnlineShop>): Outcome {
  const shop = state.shops.find((item) => item.id === shopId);
  if (!shop) return { ok: false, error: "unknown" };
  const online = { ...shop.online, ...change };
  if (!isSlug(online.slug)) return { ok: false, error: "slug" };
  if (isReservedSlug(online.slug) || state.shops.some((item) => item.id !== shopId && item.online.slug === online.slug)) return { ok: false, error: "slugTaken" };
  if (!online.pickup && !online.delivery) return { ok: false, error: "noWay" };
  return { ok: true, id: shopId, state: { ...state, shops: state.shops.map((item) => (item.id === shopId ? { ...item, online } : item)) } };
}

/** What customers may know. Cost price and exact stock are left out on purpose. */
export type PublicOption = Pick<Variant, "id" | "label" | "price" | "mrp"> & { soldOut: boolean };
export type PublicProduct = Pick<Product, "id" | "name" | "category" | "brand" | "unit" | "good" | "photos" | "about"> & { options: PublicOption[]; soldOut: boolean };

export const cheapestOf = (product: PublicProduct) => product.options.reduce((low, option) => (option.price < low.price ? option : low));

/** Goods of one shop: everything it has ever stocked, less what the owner hides. Sold out items come last. */
export function catalogue(state: State, index: StockIndex, shop: Shop): PublicProduct[] {
  return state.products
    .filter((product) => !shop.online.hidden.includes(product.id))
    .flatMap(({ id, name, category, brand, unit, good, photos, about, variants }) => {
      const options = variants
        .filter((variant) => index.has(`${variant.id}/${shop.id}`))
        .map((variant) => ({ id: variant.id, label: variant.label, price: variant.price, mrp: variant.mrp, soldOut: stockIn(index, state.shops, variant.id, shop.id) <= 0 }));
      return options.length ? [{ id, name, category, brand, unit, good, photos, about, options, soldOut: options.every((option) => option.soldOut) }] : [];
    })
    .sort((a, b) => Number(a.soldOut) - Number(b.soldOut));
}

/** Loose goods move in halves, everything else one by one. */
export const stepOf = (unit: Product["unit"]) => (allowsDecimals(unit) ? ONE / 2 : ONE);

export type Cart = Readonly<Record<string, number>>;

/** Adds or takes one step. The first tap adds one whole unit. Never goes past what the shop has. */
export function stepCart(state: State, index: StockIndex, shop: Shop, cart: Cart, variantId: string, direction: 1 | -1): Cart {
  const found = findVariant(state.products, variantId);
  if (!found) return cart;
  const now = cart[variantId] ?? 0;
  const wanted = now === 0 ? ONE : now + direction * stepOf(found.product.unit);
  const next = Math.min(wanted, stockIn(index, state.shops, variantId, shop.id));
  const rest = Object.fromEntries(Object.entries(cart).filter(([id]) => id !== variantId));
  if (next <= 0) return rest;
  return now ? { ...cart, [variantId]: next } : { ...rest, [variantId]: next };
}

export type CartLine = { variantId: string; product: Product; name: string; quantity: number; total: number; /** The shop has fewer than this now. */ short: boolean; /** No more can be added. */ full: boolean };

/** Prices and stock are read again every time, so an old cart never keeps an old price. */
export function readCart(state: State, index: StockIndex, shop: Shop, cart: Cart): CartLine[] {
  return Object.entries(cart).flatMap(([variantId, quantity]) => {
    const found = findVariant(state.products, variantId);
    if (!found || shop.online.hidden.includes(found.product.id)) return [];
    const left = stockIn(index, state.shops, variantId, shop.id);
    return [{ variantId, product: found.product, name: variantName(found.product, found.variant), quantity, total: lineTotal(found.variant.price, quantity), short: left < quantity, full: left <= quantity }];
  });
}

export function cartTotals(lines: CartLine[], online: OnlineShop, way: "pickup" | "delivery") {
  const goods = lines.reduce((sum, line) => sum + line.total, 0);
  const free = online.freeFrom !== null && goods >= online.freeFrom;
  const fee = way === "delivery" && !free ? online.fee : 0;
  return { goods, fee, total: goods + fee, missing: way === "delivery" ? Math.max(online.minimum - goods, 0) : 0 };
}
