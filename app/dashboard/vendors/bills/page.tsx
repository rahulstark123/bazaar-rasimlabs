import type { Metadata } from "next";
import { BillList } from "@/components/app/vendors/bill-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.tabs.bills };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <BillList />;
}
