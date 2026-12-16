import type { Metadata } from "next";
import { ReportsScreen } from "@/components/app/reports/reports-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.reports.title };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <ReportsScreen />;
}
