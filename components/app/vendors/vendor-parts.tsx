"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Empty } from "@/components/app/parts";
import type { Saved } from "@/components/app/store";
import { Tabs } from "@/components/app/tabs";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { reasonSchema } from "@/lib/inventory/purchase-schema";
import { cn } from "@/lib/utils";

const { vendors: text } = appText;

export const paths = {
  vendors: "/dashboard/vendors",
  vendor: (id: string) => `/dashboard/vendors/${id}`,
  orders: "/dashboard/vendors/orders",
  order: (id: string) => `/dashboard/vendors/orders/${id}`,
  bills: "/dashboard/vendors/bills",
  bill: (id: string) => `/dashboard/vendors/bills/${id}`,
};

export const VendorTabs = () => (
  <Tabs
    label={text.title}
    items={[
      { href: paths.vendors, label: text.tabs.vendors },
      { href: paths.orders, label: text.tabs.orders },
      { href: paths.bills, label: text.tabs.bills },
    ]}
  />
);

const TONES = {
  alert: "bg-red-100 text-red-900",
  wait: "bg-sand-200 text-cobalt-950",
  active: "bg-cobalt-200 text-cobalt-950",
  quiet: "border border-border text-muted-foreground",
};

export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", TONES[tone])}>{children}</span>;
}

/** "3 days late", "Due tomorrow". */
export function DueBadge({ days }: { days: number | null }) {
  const { due } = text;
  if (days === null) return <Badge tone="wait">{due.old}</Badge>;
  const count = Math.abs(days);
  const length = `${count} ${count === 1 ? due.day : due.days}`;
  if (days < 0) return <Badge tone="alert">{`${length} ${due.late}`}</Badge>;
  return <Badge tone={days <= 7 ? "wait" : "quiet"}>{days === 0 ? due.today : days === 1 ? due.tomorrow : `${due.in} ${length}`}</Badge>;
}

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="mb-6 inline-flex min-h-11 items-center gap-2 font-medium text-brand underline-offset-4 hover:underline">
    <ArrowLeft className="size-4" aria-hidden="true" />
    {children}
  </Link>
);

export const Missing = () => (
  <>
    <BackLink href={paths.vendors}>{text.back}</BackLink>
    <Empty title={text.missing}>{text.missingText}</Empty>
  </>
);

/** Asks why before something is cancelled. `reasons` can be chosen with one tap. `onConfirm` returns the problem, or null when it worked. */
export function ReasonDialog({ title, lead, action, reasons = [], onConfirm, onClose }: { title: string; lead: string; action: string; reasons?: string[]; onConfirm: (reason: string) => Promise<Saved>; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [wrong, setWrong] = useState<string>();
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mt-3 text-pretty text-muted-foreground">{lead}</p>
      <form
        noValidate
        className="mt-6 grid gap-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const parsed = reasonSchema.safeParse(reason);
          setWrong(parsed.error?.issues[0].message);
          if (!parsed.success) return;
          const saved = await onConfirm(parsed.data);
          if (saved.ok) onClose();
          else setProblem(saved.message);
        }}
      >
        {reasons.length > 0 && (
          <div role="radiogroup" aria-label={text.reason} className="flex flex-wrap gap-2">
            {reasons.map((item) => (
              <ChoicePill key={item} type="radio" name="reason" checked={reason === item} onChange={() => setReason(item)}>
                {item}
              </ChoicePill>
            ))}
          </div>
        )}
        <Field id="cancel-reason" autoComplete="off" maxLength={120} label={text.reason} value={reason} onChange={(event) => setReason(event.target.value)} error={wrong} />
        <FormError message={problem} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base">
            {action}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} className="h-13 flex-1 text-base">
            {text.keep}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

