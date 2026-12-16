import type { Metadata } from "next";
import { TransferDetail } from "@/components/app/transfers/transfer-detail";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.transfers.one };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <TransferDetail />;
}
