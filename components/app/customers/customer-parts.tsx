import { appText } from "@/data/content";
import type { Customer } from "@/lib/inventory/customers";
import type { State } from "@/lib/inventory/model";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { payAccounts } from "@/lib/payments";
import { whatsappLink } from "@/lib/whatsapp";

const { customers: text } = appText;
export const CUSTOMERS = "/dashboard/customers";
export const customerPath = (id: string) => `${CUSTOMERS}/${id}`;

/** "since 12 Dec". */
export const sinceWords = (since: string) => `${text.since} ${since ? formatDate(since) : text.old}`;

/** A polite reminder. Nothing is sent until the owner presses send in WhatsApp. */
export function reminderLink(state: State, business: string, customer: Customer, balance: number, shopId: string): string {
  const upi = payAccounts(state.pay, shopId).find((account) => account.upi)?.upi;
  const { message } = text;
  return whatsappLink(customer.phone, [`${message.hello} ${customer.name}. ${formatPaise(balance)} ${message.pending} ${business}.`, upi && `${message.upi} ${upi}.`, message.thanks].filter(Boolean).join(" "));
}
