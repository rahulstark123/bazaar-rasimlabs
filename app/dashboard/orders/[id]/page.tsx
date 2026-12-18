import type { Metadata } from "next";
import { WebOrderDetail } from "@/components/app/orders/web-order-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.webOrders.one };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <WebOrderDetail />;
}
