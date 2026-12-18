import { creditOf, type Actor, type Outcome, type Payment, type Sale, type State } from "@/lib/inventory/model";

/** People who buy now and pay later. What someone owes is never stored: it is added up from bills, returns and payments. */
export type Customer = {
  id: string;
  name: string;
  /** Empty when not known. */
  phone: string;
  address: string;
  note: string;
  /** Owed from before Bazaar. Below zero when the customer paid ahead. */
  opening: number;
};
export type CustomerPayment = { id: string; customerId: string; shopId: string; at: string; by: string; amount: number; mode: Payment; note: string; cancelled: { at: string; by: string; reason: string } | null };

export type CustomerRow = { id: string; at: string; kind: "opening" | "sale" | "return" | "payment"; sale?: Sale; payment?: CustomerPayment; change: number; balance: number };

/** The customer's account, newest first. A positive balance is owed to the shop. */
export function customerAccount(state: Pick<State, "customers" | "sales" | "customerPayments">, customerId: string): CustomerRow[] {
  const customer = state.customers.find((item) => item.id === customerId);
  if (!customer) return [];
  const moves: Omit<CustomerRow, "balance">[] = [
    ...state.sales.filter((sale) => sale.customerId === customerId).map((sale) => ({ id: sale.id, at: sale.at, kind: sale.returnOf ? ("return" as const) : ("sale" as const), sale, change: creditOf(sale) })),
    ...state.customerPayments.filter((payment) => payment.customerId === customerId).map((payment) => ({ id: payment.id, at: payment.at, kind: "payment" as const, payment, change: payment.cancelled ? 0 : -payment.amount })),
  ];
  moves.reverse();
  moves.sort((a, b) => a.at.localeCompare(b.at));
  if (customer.opening) moves.unshift({ id: "opening", at: "", kind: "opening", change: customer.opening });
  let balance = 0;
  return moves.map((move) => ({ ...move, balance: (balance += move.change) })).reverse();
}

export const customerBalance = (state: Pick<State, "customers" | "sales" | "customerPayments">, customerId: string) => customerAccount(state, customerId)[0]?.balance ?? 0;

/** What all customers owe together. Money paid ahead by one does not lower what another owes. */
export function moneyToCollect(state: State) {
  const balances = state.customers.map((customer) => customerBalance(state, customer.id)).filter((balance) => balance > 0);
  return { total: balances.reduce((sum, balance) => sum + balance, 0), people: balances.length };
}

/** When the oldest unpaid bill was made, taking payments as settling the oldest first. Null when nothing is owed, "" when it is from before Bazaar. */
export function owedSince(state: State, customerId: string): string | null {
  const account = customerAccount(state, customerId).reverse();
  let settled = -account.reduce((sum, row) => sum + Math.min(row.change, 0), 0);
  for (const row of account) {
    if (row.change <= 0) continue;
    if (row.change > settled) return row.at;
    settled -= row.change;
  }
  return null;
}

export function saveCustomer(state: State, input: Omit<Customer, "id">, customerId?: string): Outcome {
  if (customerId && !state.customers.some((item) => item.id === customerId)) return { ok: false, error: "unknown" };
  if (input.phone && state.customers.some((item) => item.id !== customerId && item.phone === input.phone)) return { ok: false, error: "customerTwice" };
  const id = customerId ?? `k${state.nextId}`;
  const customer = { ...input, id };
  return { ok: true, id, state: { ...state, nextId: state.nextId + 1, customers: customerId ? state.customers.map((item) => (item.id === id ? customer : item)) : [...state.customers, customer] } };
}

/** Takes the name, number and payments away. The bills stay in the reports, without the name. */
export function deleteCustomer(state: State, customerId: string): Outcome {
  if (!state.customers.some((item) => item.id === customerId)) return { ok: false, error: "unknown" };
  return {
    ok: true,
    id: customerId,
    state: {
      ...state,
      customers: state.customers.filter((item) => item.id !== customerId),
      customerPayments: state.customerPayments.filter((payment) => payment.customerId !== customerId),
      sales: state.sales.map((sale) => (sale.customerId === customerId ? { ...sale, customerId: null } : sale)),
    },
  };
}

/** Writes down money that came. More than is owed is kept as paid ahead. */
export function takePayment(state: State, input: Pick<CustomerPayment, "customerId" | "shopId" | "amount" | "mode" | "note">, { at, by }: Actor): Outcome {
  if (!state.customers.some((item) => item.id === input.customerId) || !state.shops.some((shop) => shop.id === input.shopId)) return { ok: false, error: "unknown" };
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return { ok: false, error: "badAmount" };
  const id = `c${state.nextId}`;
  return { ok: true, id, state: { ...state, nextId: state.nextId + 1, customerPayments: [{ ...input, id, at, by, cancelled: null }, ...state.customerPayments] } };
}

/** A payment written down by mistake. It stays in the account, crossed out. */
export function cancelTaken(state: State, paymentId: string, reason: string, { at, by }: Actor): Outcome {
  const payment = state.customerPayments.find((item) => item.id === paymentId);
  if (!payment || payment.cancelled) return { ok: false, error: "unknown" };
  return { ok: true, id: paymentId, state: { ...state, customerPayments: state.customerPayments.map((item) => (item === payment ? { ...item, cancelled: { at, by, reason } } : item)) } };
}
