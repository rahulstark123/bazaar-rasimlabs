import { findVariant, freeStock, type Payment, type Shop, type State } from "@/lib/inventory/model";
import { ONE, lineTotal, type Unit } from "@/lib/inventory/quantity";
import { isOpenWebOrder, type WebOrder } from "@/lib/online/orders";
import { catalogue, stepOf, type Cart, type PublicOption, type PublicProduct } from "@/lib/online/shop";
import { onlinePayments, payAccounts, type PayAccount } from "@/lib/payments";

/**
 * Everything a customer's browser gets about a shop. Cost prices, hidden goods and how much stock is left are not in it,
 * so nobody can find them by looking behind the page.
 */
export type PublicShop = { business: string; shop: Shop; products: PublicProduct[]; payments: Payment[]; /** Only its owner gets a closed page, to see the design. */ closed: boolean };

export function publicShop(business: string, state: State, shop: Shop): PublicShop {
  return {
    business,
    shop: { ...shop, online: { ...shop.online, hidden: [] } },
    products: catalogue(state, freeStock(state), shop),
    payments: onlinePayments(state.pay),
    closed: !shop.online.live,
  };
}

/** More of one thing than this is a call to the shop, not a tap. */
const MOST = 99 * ONE;

export type PublicLine = { variantId: string; product: PublicProduct; name: string; quantity: number; total: number; /** It cannot be bought in this quantity now. */ short: boolean; /** No more can be added. */ full: boolean };
/** What the server said it does not have enough of, and how much was asked for. */
export type TooMany = { variantId: string; quantity: number } | null;

function findOption(products: PublicProduct[], variantId: string): { product: PublicProduct; option: PublicOption } | null {
  for (const product of products) {
    const option = product.options.find((item) => item.id === variantId);
    if (option) return { product, option };
  }
  return null;
}

/** Prices come from the page as it is now, so an old cart never keeps an old price. Goods that are gone are left out. */
export function readPublicCart(products: PublicProduct[], cart: Cart, tooMany: TooMany = null): PublicLine[] {
  return Object.entries(cart).flatMap(([variantId, quantity]) => {
    const found = findOption(products, variantId);
    if (!found) return [];
    const { product, option } = found;
    const asked = tooMany?.variantId === variantId ? tooMany.quantity : Infinity;
    const short = option.soldOut || quantity >= asked;
    return [{ variantId, product, name: option.label ? `${product.name}, ${option.label}` : product.name, quantity, total: lineTotal(option.price, quantity), short, full: short || quantity >= MOST }];
  });
}

/** Adds or takes one step. The first tap adds one whole unit. */
export function stepPublicCart(products: PublicProduct[], cart: Cart, variantId: string, direction: 1 | -1): Cart {
  const found = findOption(products, variantId);
  if (!found) return cart;
  const now = cart[variantId] ?? 0;
  const next = now === 0 ? ONE : Math.min(now + direction * stepOf(found.product.unit), MOST);
  if (next > 0 && !(now === 0 && direction < 0)) return { ...cart, [variantId]: next };
  return Object.fromEntries(Object.entries(cart).filter(([id]) => id !== variantId));
}

/** What the customer sees of their own order. Name, number and address are left out, because the link can be passed on. */
export type PublicOrder = Pick<WebOrder, "number" | "status" | "reason" | "way" | "payment" | "paid" | "fee" | "total"> & {
  lines: { name: string; quantity: number; total: number; unit: Unit }[];
  open: boolean;
  /** Null when there is nothing to pay by UPI. `account` and `link` come only after the shop accepts. */
  upi: { account: PayAccount | null; link: string | null } | null;
};

export function publicOrder(state: State, order: WebOrder): PublicOrder {
  const { number, status, reason, way, payment, paid, fee, total } = order;
  const open = isOpenWebOrder(order);
  const [account] = payAccounts(state.pay, order.shopId);
  const link = state.pay.link?.url ?? null;
  const canPay = open && payment === "upi" && Boolean(account || link);
  const now = status !== "new" && !paid;
  return {
    number, status, reason, way, payment, paid, fee, total, open,
    lines: order.lines.map((line) => ({ name: line.name, quantity: line.quantity, total: line.total, unit: findVariant(state.products, line.variantId)?.product.unit ?? "piece" })),
    upi: canPay ? { account: now && account ? { ...account, shopIds: [] } : null, link: now ? link : null } : null,
  };
}
