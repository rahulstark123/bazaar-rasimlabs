import type { Metadata } from "next";
import { StaffScreen } from "@/components/app/staff-screen";
import { appText } from "@/data/content";

export const metadata: Metadata = { title: appText.staff.title };

// The whole business comes with the layout, after the login is checked, so there is nothing to show before that.
export const instant = false;

export default function Page() {
  return <StaffScreen />;
}
