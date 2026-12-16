import type { Metadata } from "next";
import { ShopFrame } from "@/components/shop/shop-frame";

// TODO: with a backend, read the shop on the server: its own title and share text, a real 404, and search engines allowed.
export const metadata: Metadata = { robots: { index: false } };

export default function ShopLayout({ children }: LayoutProps<"/[shop]">) {
  return <ShopFrame>{children}</ShopFrame>;
}
