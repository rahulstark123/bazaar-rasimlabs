import type { Metadata } from "next";
import { CartScreen } from "@/components/shop/cart-screen";
import { shopText } from "@/data/content";

export const metadata: Metadata = { title: shopText.cart, robots: { index: false } };
export const instant = false;

export default function Page() {
  return <CartScreen />;
}
