"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { useOpenForm } from "@/components/app/open-form";
import { Empty, amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { TRANSFERS, TransferBadge } from "@/components/app/transfers/transfer-parts";
import { BackLink, ReasonDialog } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { findVariant } from "@/lib/inventory/model";
import { formatQuantity } from "@/lib/inventory/quantity";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { cancelTransfer, missingIn } from "@/lib/inventory/transfers";
import { cn, newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

const { transfers: text } = appText;
const when = (step: { at: string; by: string }) => `${step.by} · ${formatDate(step.at)}, ${formatTime(step.at)}`;

export function TransferDetail() {
  const openForm = useOpenForm();
  const { id } = useParams<{ id: string }>();
  const { state, keep, actor } = useStore();
  const [cancelling, setCancelling] = useState(false);
  const transfer = state.transfers.find((item) => item.id === id);
  const back = <BackLink href={TRANSFERS}>{text.back}</BackLink>;
  if (!transfer) {
    return (
      <>
        {back}
        <Empty title={text.missing}>{text.emptyText}</Empty>
      </>
    );
  }

  const shopName = (shopId: string) => state.shops.find((shop) => shop.id === shopId)?.name ?? "";
  const from = shopName(transfer.fromId);
  const to = shopName(transfer.toId);
  const { status, ended } = transfer;
  const short = missingIn(transfer).length > 0;
  const unitOf = (variantId: string) => findVariant(state.products, variantId)?.product.unit ?? "piece";
  const message = [`${transfer.number} ${text.message.coming} ${from}.`, "", ...transfer.lines.map((line, index) => `${index + 1}. ${line.name}: ${amount(line.quantity, unitOf(line.variantId))}`), "", transfer.note, text.message.check].filter((line, index, all) => line || all[index - 1]).join("\n");
  const steps = [
    { name: text.steps.sent, about: when(transfer), done: true },
    ...(status === "cancelled" ? [] : [{ name: text.steps.way, about: status === "sent" ? text.steps.waiting.replace("{shop}", to) : "", done: true }]),
    { name: status === "cancelled" ? text.steps.cancelled : text.steps.received, about: ended ? when(ended) : "", done: Boolean(ended) },
  ];

  return (
    <>
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-x-3 font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">
            {from}
            <ArrowRight className="size-7 shrink-0 text-brand" aria-hidden="true" />
            <span className="sr-only">{text.arrow}</span>
            {to}
          </h1>
          <p className="mt-2 tabular-nums text-muted-foreground">{[transfer.number, transfer.note].filter(Boolean).join(" · ")}</p>
        </div>
        <TransferBadge transfer={transfer} />
      </div>

      {status === "sent" && (
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={() => openForm({ kind: "receive", transferId: transfer.id })} className="h-13 flex-1 px-7 text-base sm:flex-none">
            {text.receive}
          </Button>
          <Button asChild variant="outline" className="h-13 flex-1 px-6 text-base sm:flex-none">
            {/* WhatsApp asks who to send it to. */}
            <a href={whatsappLink("", message)} {...newTab}>
              <MessageCircle aria-hidden="true" />
              {text.tell}
            </a>
          </Button>
          <Button variant="ghost" onClick={() => setCancelling(true)} className="h-13 px-6 text-base">
            {text.cancel}
          </Button>
        </div>
      )}
      {short && transfer.loss && (
        <div className="mt-6 rounded-2xl bg-sand-200 p-5 text-cobalt-950">
          <p className="font-semibold">{text.losses[transfer.loss].replace("{shop}", from)}</p>
          <p className="text-pretty">{text.lossNote[transfer.loss].replace("{shop}", from)}</p>
          {transfer.reason && <p className="wrap-anywhere mt-2">{transfer.reason}</p>}
        </div>
      )}
      {status === "cancelled" && <p className="mt-6 rounded-2xl bg-secondary p-4 text-secondary-foreground">{transfer.reason}</p>}

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <table className="w-full text-left tabular-nums">
          <caption className="sr-only">{text.goods}</caption>
          <thead>
            <tr className="border-b-2 border-foreground text-sm">
              <th scope="col" className="py-2.5 pr-3 font-semibold">{text.product}</th>
              <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.sent}</th>
              {status === "received" && <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.got}</th>}
              {short && <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.gone}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {transfer.lines.map((line) => {
              const gone = line.quantity - line.received;
              return (
                <tr key={line.variantId}>
                  <th scope="row" className="py-3.5 pr-3 font-medium">
                    {line.name}
                    {status === "received" && <span className="block text-sm font-normal text-muted-foreground">{appText.unitsMany[unitOf(line.variantId)]}</span>}
                  </th>
                  <td className="py-3.5 pl-3 text-right font-semibold">{status === "received" ? formatQuantity(line.quantity) : amount(line.quantity, unitOf(line.variantId))}</td>
                  {status === "received" && <td className="py-3.5 pl-3 text-right font-semibold">{formatQuantity(line.received)}</td>}
                  {short && <td className={cn("py-3.5 pl-3 text-right font-semibold", gone > 0 ? "text-red-700 dark:text-red-300" : "text-muted-foreground")}>{formatQuantity(gone)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        <ol className="grid gap-5 border-l-2 border-border pl-5">
          {steps.map((step) => (
            <li key={step.name} className="relative">
              <span aria-hidden="true" className={cn("absolute -left-[1.75rem] top-1 size-3.5 rounded-full border-2", step.done ? "border-brand bg-brand" : "border-foreground/40 bg-background")} />
              <p className={cn("font-medium", !step.done && "text-muted-foreground")}>{step.name}</p>
              {step.about && <p className="text-pretty text-sm tabular-nums text-muted-foreground">{step.about}</p>}
            </li>
          ))}
        </ol>
      </div>
      {cancelling && (
        <ReasonDialog
          title={text.cancelTitle}
          lead={text.cancelText}
          action={text.cancel}
          reasons={text.cancelReasons}
          onConfirm={(reason) => keep(cancelTransfer(state, transfer.id, reason, actor()), `${transfer.number} ${text.cancelled}`)}
          onClose={() => setCancelling(false)}
        />
      )}
    </>
  );
}
