import type { Metadata } from "next";
import { BillsScreen } from "@/components/app/billing/bills-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.billing.bills.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <BillsScreen />;
}
