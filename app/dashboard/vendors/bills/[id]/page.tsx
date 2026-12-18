import type { Metadata } from "next";
import { BillDetail } from "@/components/app/vendors/bill-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.account.bill };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <BillDetail />;
}
