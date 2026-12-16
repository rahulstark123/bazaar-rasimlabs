import type { Metadata } from "next";
import { ShopsScreen } from "@/components/app/shops-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.shops.title };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <ShopsScreen />;
}
