import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopFrame, ShopMessage } from "@/components/shop/shop-frame";
import { shopText as text } from "@/data/content";
import { fullShopName } from "@/lib/online/shop";
import { readShopPage } from "@/lib/server/shop-page";
import { SITE } from "@/lib/site";
import { shopPath } from "@/lib/slug";

// The whole page waits for the shop, so a wrong address is a real 404 and goods are there at once, also for search engines.
export const instant = false;

export async function generateMetadata({ params }: LayoutProps<"/[code]/[shop]">): Promise<Metadata> {
  const page = await readShopPage((await params).code);
  if (!page?.shop || page.closed) return { title: page ? text.closed : text.missing, robots: { index: false } };
  const { business, shop } = page;
  const title = fullShopName(business, shop.name);
  const description = [shop.online.tagline, shop.online.address || shop.city].filter(Boolean).join(". ");
  const { cover, logo } = shop.online.look;
  const picture = cover ?? logo;
  const url = `${SITE.url}${shopPath(shop.online)}`;
  return { title: { default: title, template: `%s | ${title}` }, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: SITE.fullName, ...(picture && { images: [picture] }) } };
}

export default async function ShopLayout({ children, params }: LayoutProps<"/[code]/[shop]">) {
  const page = await readShopPage((await params).code);
  if (!page) notFound();
  if (!page.shop) return <ShopMessage title={text.closed}>{text.closedText}</ShopMessage>;
  return <ShopFrame page={page}>{children}</ShopFrame>;
}
