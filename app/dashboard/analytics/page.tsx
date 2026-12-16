import type { Metadata } from "next";
import { AnalyticsScreen } from "@/components/app/analytics/analytics-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.analytics.title };

// The sample business opens in the browser only, so there is no server render to check. Remove when a backend is added.
export const instant = false;

export default function Page() {
  return <AnalyticsScreen />;
}
