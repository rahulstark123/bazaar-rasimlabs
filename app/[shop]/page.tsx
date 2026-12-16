import type { Metadata } from "next";
import { ShopScreen } from "@/components/shop/shop-screen";
import { shopText } from "@/data/content";

export const metadata: Metadata = { title: shopText.shop };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <ShopScreen />;
}
