import type { Metadata } from "next";
import { BillDetail } from "@/components/app/vendors/bill-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.account.bill };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <BillDetail />;
}
