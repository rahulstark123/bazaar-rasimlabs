import type { Metadata } from "next";
import { OrderList } from "@/components/app/vendors/order-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.vendors.tabs.orders };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <OrderList />;
}
