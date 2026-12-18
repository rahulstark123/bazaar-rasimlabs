"use client";

import { createContext, useContext } from "react";
import type { SendStart } from "@/components/app/transfers/send-form";
import type { PurchaseMode } from "@/lib/inventory/purchase-schema";

/** Every add and edit form of the owner app, and the questions for AI. They open over the page the owner is on, never as a page. */
export type OpenForm =
  | { kind: "product"; id?: string }
  | { kind: "vendor"; id?: string }
  | { kind: "customer"; id?: string }
  | { kind: "purchase"; mode: PurchaseMode; vendorId?: string; orderId?: string }
  | ({ kind: "send" } & SendStart)
  | { kind: "receive"; transferId: string }
  | { kind: "payAccount"; id?: string }
  | { kind: "bank" | "payLink" | "ask" }
  | { kind: "design" | "details" | "goods"; shopId: string };

export const OpenFormContext = createContext<((form: OpenForm) => void) | null>(null);

/** Gives a function that opens a form, such as `openForm({ kind: "product" })`. */
export function useOpenForm() {
  const open = useContext(OpenFormContext);
  if (!open) throw new Error("useOpenForm needs FormsProvider");
  return open;
}
