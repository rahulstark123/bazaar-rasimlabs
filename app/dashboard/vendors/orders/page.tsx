import type { Metadata } from "next";
import { OrderList } from "@/components/app/vendors/order-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.tabs.orders };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <OrderList />;
}
