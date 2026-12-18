import type { Metadata } from "next";
import { VendorDetail } from "@/components/app/vendors/vendor-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.purchase.vendor };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <VendorDetail />;
}
