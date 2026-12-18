import type { Metadata } from "next";
import { BillList } from "@/components/app/vendors/bill-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.tabs.bills };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <BillList />;
}
