import type { Metadata } from "next";
import { OrderDetail } from "@/components/app/vendors/order-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.orders.one };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <OrderDetail />;
}
