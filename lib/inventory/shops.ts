import type { Actor, Outcome, Shop, State } from "@/lib/inventory/model";
import { customerBalance } from "@/lib/inventory/customers";
import { allDues, sumDues, vendorBalance } from "@/lib/inventory/purchases";
import { isOpenWebOrder } from "@/lib/online/orders";
import { cancelTransfer } from "@/lib/inventory/transfers";

/** Only the name and city. The online link stays the same, because customers already have it. */
export function renameShop(state: State, shopId: string, { name, city }: Pick<Shop, "name" | "city">): Outcome {
  if (!state.shops.some((shop) => shop.id === shopId)) return { ok: false, error: "unknown" };
  return { ok: true, id: shopId, state: { ...state, shops: state.shops.map((shop) => (shop.id === shopId ? { ...shop, name, city } : shop)) } };
}

/** What goes away with a shop, so the owner can be told before saying yes. */
export function shopContents(state: State, shopId: string) {
  const mine = <T extends { shopId: string }>(list: T[]) => list.filter((item) => item.shopId === shopId);
  const orders = mine(state.webOrders);
  return {
    orders: orders.length,
    openOrders: orders.filter(isOpenWebOrder).length,
    sales: mine(state.sales).length,
    stockChanges: mine(state.entries).length,
    purchases: mine(state.orders).length + mine(state.bills).length,
    transfers: state.transfers.filter((transfer) => transfer.fromId === shopId || transfer.toId === shopId).length,
    owed: sumDues(allDues(state).filter((due) => due.bill?.shopId === shopId)),
  };
}

/**
 * Takes a shop away with everything that belongs to it. This cannot be undone.
 * The product list stays, because all shops share it. What is owed to vendors and by customers stays too: it moves into their opening balance.
 */
export function deleteShop(state: State, shopId: string, actor: Actor): Outcome {
  if (!state.shops.some((shop) => shop.id === shopId)) return { ok: false, error: "unknown" };
  if (state.shops.length === 1) return { ok: false, error: "lastShop" };
  let next = state;
  // Goods another shop has sent here go back to it.
  for (const transfer of state.transfers.filter((item) => item.status === "sent" && item.toId === shopId)) {
    const outcome = cancelTransfer(next, transfer.id, "", actor);
    if (!outcome.ok) return outcome;
    next = outcome.state;
  }
  const others = <T extends { shopId: string }>(list: T[]) => list.filter((item) => item.shopId !== shopId);
  const bills = new Set(state.bills.filter((bill) => bill.shopId === shopId).map((bill) => bill.id));
  const orders = new Set(state.orders.filter((order) => order.shopId === shopId).map((order) => order.id));
  next = {
    ...next,
    shops: next.shops.filter((shop) => shop.id !== shopId),
    entries: others(next.entries),
    sales: others(next.sales),
    webOrders: others(next.webOrders),
    orders: others(next.orders),
    bills: others(next.bills).map((bill) => (bill.orderId && orders.has(bill.orderId) ? { ...bill, orderId: null } : bill)),
    payments: next.payments.filter((payment) => !payment.billId || !bills.has(payment.billId)),
    customerPayments: others(next.customerPayments),
    transfers: next.transfers.filter((transfer) => transfer.fromId !== shopId && transfer.toId !== shopId),
    members: next.members.map((member) => ({ ...member, shopIds: member.shopIds.filter((id) => id !== shopId) })),
    pay: {
      ...next.pay,
      // An account without shops is for every shop, so one that was only for this shop must go.
      accounts: next.pay.accounts.flatMap((account) => {
        if (!account.shopIds.includes(shopId)) return [account];
        const shopIds = account.shopIds.filter((id) => id !== shopId);
        return shopIds.length ? [{ ...account, shopIds }] : [];
      }),
    },
  };
  const left = next;
  return {
    ok: true,
    id: shopId,
    state: {
      ...left,
      customers: left.customers.map((customer) => ({ ...customer, opening: customer.opening + customerBalance(state, customer.id) - customerBalance(left, customer.id) })),
      vendors: left.vendors.map((vendor) => ({ ...vendor, opening: vendor.opening + vendorBalance(state, vendor.id) - vendorBalance(left, vendor.id) })),
    },
  };
}
