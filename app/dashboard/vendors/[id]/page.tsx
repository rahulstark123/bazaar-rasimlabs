import type { Metadata } from "next";
import { VendorDetail } from "@/components/app/vendors/vendor-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.purchase.vendor };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <VendorDetail />;
}
