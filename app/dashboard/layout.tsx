import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";

export const metadata: Metadata = { robots: { index: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return <AppFrame>{children}</AppFrame>;
}
