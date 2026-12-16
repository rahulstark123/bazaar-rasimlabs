import type { Metadata } from "next";
import { TransferList } from "@/components/app/transfers/transfer-list";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.transfers.tabs.transfers };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <TransferList />;
}
