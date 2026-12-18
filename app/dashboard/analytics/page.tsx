import type { Metadata } from "next";
import { AnalyticsScreen } from "@/components/app/analytics/analytics-screen";
import { PlanGate } from "@/components/app/plan-lock";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.analytics.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return (
    <PlanGate feature="analytics">
      <AnalyticsScreen />
    </PlanGate>
  );
}
