import { Tabs } from "@/components/app/tabs";
import { Badge } from "@/components/app/vendors/vendor-parts";
import { appText } from "@/data/content";
import { missingIn, type Transfer } from "@/lib/inventory/transfers";

const { transfers: text } = appText;

export const CHANGES = "/dashboard/stock/changes";
export const TRANSFERS = "/dashboard/stock/transfers";
export const transferPath = (id: string) => `${TRANSFERS}/${id}`;

export const StockTabs = () => <Tabs label={appText.stock.title} items={[{ href: "/dashboard/stock", label: text.tabs.stock }, { href: CHANGES, label: text.tabs.changes }, { href: TRANSFERS, label: text.tabs.transfers }]} />;

export function TransferBadge({ transfer }: { transfer: Transfer }) {
  if (missingIn(transfer).length > 0) return <Badge tone="alert">{text.status.short}</Badge>;
  return <Badge tone={transfer.status === "sent" ? "active" : "quiet"}>{text.status[transfer.status]}</Badge>;
}
