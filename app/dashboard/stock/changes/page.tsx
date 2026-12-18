import type { Metadata } from "next";
import { StockChanges } from "@/components/app/stock-changes";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.stock.changesTitle };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <StockChanges />;
}
