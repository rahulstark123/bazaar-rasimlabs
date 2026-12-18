import { PlanGate } from "@/components/app/plan-lock";

/** Vendors, their orders and their bills come with Pro. */
export default function Layout({ children }: LayoutProps<"/dashboard/vendors">) {
  return <PlanGate feature="vendors">{children}</PlanGate>;
}
