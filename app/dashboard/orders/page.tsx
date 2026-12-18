import type { Metadata } from "next";
import { OrdersScreen } from "@/components/app/orders/orders-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.webOrders.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <OrdersScreen />;
}
