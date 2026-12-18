import type { Metadata } from "next";
import { VendorList } from "@/components/app/vendors/vendor-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <VendorList />;
}
