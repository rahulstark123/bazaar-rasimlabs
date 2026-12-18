import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderScreen } from "@/components/shop/order-screen";
import { shopText } from "@/data/content";
import { readOrder } from "@/lib/server/shop-page";

// The address is the key to this order, so it is not told to other websites.
export const metadata: Metadata = { title: shopText.order, robots: { index: false }, referrer: "no-referrer" };
export const instant = false;

/** The customer's own order. It opens only with the secret link. */
export default async function Page({ params }: PageProps<"/[code]/[shop]/order/[token]">) {
  const { code, token } = await params;
  const order = await readOrder(token, code);
  if (!order) notFound();
  return <OrderScreen token={token} first={order} />;
}
