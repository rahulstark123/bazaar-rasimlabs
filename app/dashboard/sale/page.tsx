import type { Metadata } from "next";
import { SaleScreen } from "@/components/app/sale-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.sale.title };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <SaleScreen />;
}
