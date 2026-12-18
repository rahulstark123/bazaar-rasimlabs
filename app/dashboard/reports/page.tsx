import type { Metadata } from "next";
import { ReportsScreen } from "@/components/app/reports/reports-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.reports.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <ReportsScreen />;
}
