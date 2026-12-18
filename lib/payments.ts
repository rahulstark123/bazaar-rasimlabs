import type { Outcome, Payment, State } from "@/lib/inventory/model";

/** How customers pay the owner. The money always goes straight to the owner: the app only shows where to send it. */

export type PayAccount = {
  id: string;
  /** The name the customer sees in their UPI app. */
  name: string;
  /** Can be empty when the owner uses a photo of their own QR code. */
  upi: string;
  /** The owner's own QR code. Without it, one is made from the UPI ID. */
  photo: string | null;
  /** Empty means every shop. */
  shopIds: string[];
};
export type BankAccount = { holder: string; account: string; ifsc: string };
/** A payment page the owner made with a payment company, for cards and net banking. */
export type PayLink = { company: string; url: string };
export type PaySettings = {
  accounts: PayAccount[];
  bank: BankAccount | null;
  link: PayLink | null;
  /** What customers can choose on the online shop. */
  online: Record<Payment, boolean>;
  /** What is printed on bills that are not paid yet. */
  bill: { qr: boolean; bank: boolean };
};

export const newPaySettings = (): PaySettings => ({ accounts: [], bank: null, link: null, online: { cash: true, upi: true }, bill: { qr: true, bank: false } });

/** The accounts one shop can use. Its own come before the ones for every shop. */
export function payAccounts({ accounts }: PaySettings, shopId: string): PayAccount[] {
  return [...accounts.filter((item) => item.shopIds.includes(shopId)), ...accounts.filter((item) => item.shopIds.length === 0)];
}

export const onlinePayments = ({ online }: PaySettings) => (["cash", "upi"] as const).filter((payment) => online[payment]);

const keep = (state: State, change: Partial<PaySettings>, id = ""): Outcome => ({ ok: true, id, state: { ...state, pay: { ...state.pay, ...change } } });

export function savePay(state: State, change: Partial<Omit<PaySettings, "accounts">>): Outcome {
  if (change.online && !change.online.cash && !change.online.upi) return { ok: false, error: "noPayWay" };
  return keep(state, change);
}

export function savePayAccount(state: State, input: Omit<PayAccount, "id">, accountId?: string): Outcome {
  const { accounts } = state.pay;
  if (accountId && !accounts.some((item) => item.id === accountId)) return { ok: false, error: "unknown" };
  if (input.upi && accounts.some((item) => item.id !== accountId && item.upi.toLowerCase() === input.upi.toLowerCase())) return { ok: false, error: "upiTwice" };
  const id = accountId ?? `u${state.nextId}`;
  const account = { ...input, id };
  return keep({ ...state, nextId: state.nextId + 1 }, { accounts: accountId ? accounts.map((item) => (item.id === id ? account : item)) : [...accounts, account] }, id);
}

export const removePayAccount = (state: State, id: string): Outcome => keep(state, { accounts: state.pay.accounts.filter((item) => item.id !== id) }, id);

/** The first account is the one customers see. */
export function putPayAccountFirst(state: State, id: string): Outcome {
  const first = state.pay.accounts.find((item) => item.id === id);
  return first ? keep(state, { accounts: [first, ...state.pay.accounts.filter((item) => item !== first)] }, id) : { ok: false, error: "unknown" };
}

/** The link inside a UPI QR code. Any UPI app opens it with the name, and the amount when there is one. */
export function upiLink({ upi, name }: Pick<PayAccount, "upi" | "name">, paise = 0, note = ""): string {
  const parts = [`pa=${upi}`, `pn=${encodeURIComponent(name)}`];
  if (paise > 0) parts.push(`am=${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, "0")}`);
  parts.push("cu=INR");
  if (note) parts.push(`tn=${encodeURIComponent(note)}`);
  return `upi://pay?${parts.join("&")}`;
}
