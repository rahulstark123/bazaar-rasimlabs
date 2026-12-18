"use client";

import { useState, type ReactNode } from "react";
import { Copy, Plus } from "lucide-react";
import { useOpenForm } from "@/components/app/open-form";
import { Empty, PageHeading, sectionTitle } from "@/components/app/parts";
import { SettingsTabs } from "@/components/app/settings/settings-tabs";
import { ShowQr } from "@/components/app/settings/show-qr";
import { useStore } from "@/components/app/store";
import { QrPicture } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { appText } from "@/data/content";
import type { CommandInput } from "@/lib/business/commands";
import { type PayAccount } from "@/lib/payments";

const { settings: text } = appText;

function Section({ title, lead, action, children }: { title: string; lead: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-t border-border pt-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <h2 className={sectionTitle}>{title}</h2>
        <p className="mt-1.5 text-pretty text-muted-foreground">{lead}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Choice({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: () => void }) {
  return (
    <li className="flex items-center justify-between gap-5 py-3">
      <div>
        <p className="font-medium">{label}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </li>
  );
}

const list = "divide-y divide-border border-y border-border";

function Account({ account }: { account: PayAccount }) {
  const { state, keepOrSay } = useStore();
  const openForm = useOpenForm();
  const [open, setOpen] = useState<"show" | "remove" | null>(null);
  const close = () => setOpen(null);
  // The order matters only between accounts of the same shops.
  const rivals = state.pay.accounts.filter((item) => (account.shopIds.length ? item.shopIds.some((id) => account.shopIds.includes(id)) : item.shopIds.length === 0));
  const many = rivals.length > 1;
  const first = rivals[0] === account;
  const shops = account.shopIds.length ? state.shops.filter((shop) => account.shopIds.includes(shop.id)).map((shop) => shop.name).join(", ") : text.upi.every;
  return (
    <li className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:p-6">
      <QrPicture account={account} className="w-36 shrink-0 self-start" />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere text-xl font-semibold leading-tight">{account.upi || account.name}</p>
        {account.upi && <p className="wrap-anywhere mt-1">{account.name}</p>}
        <p className="mt-1 text-sm text-muted-foreground">{shops}</p>
        {many && first && <p className="mt-2 text-sm font-medium text-brand">{text.upi.first}</p>}
        <Button onClick={() => setOpen("show")} className="mt-4 h-12 px-6 text-base">
          {text.upi.show}
        </Button>
        <div className="-ml-4 mt-2 flex flex-wrap">
          <Button variant="ghost" size="sm" onClick={() => openForm({ kind: "payAccount", id: account.id })}>
            {text.edit}
          </Button>
          {many && !first && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => keepOrSay("putPayAccountFirst", { accountId: account.id }, text.saved)}
            >
              {text.upi.makeFirst}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setOpen("remove")}>
            {text.remove}
          </Button>
        </div>
      </div>
      {open === "show" && <ShowQr account={account} onClose={close} />}
      {open === "remove" && (
        <Dialog title={text.upi.removeTitle} onClose={close}>
          <p className="mt-2 text-muted-foreground">{text.upi.removeText}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => keepOrSay("removePayAccount", { accountId: account.id }, text.upi.removed)} className="h-13 flex-1 text-base">
              {text.remove}
            </Button>
            <Button variant="outline" onClick={close} className="h-13 flex-1 text-base">
              {appText.cancel}
            </Button>
          </div>
        </Dialog>
      )}
    </li>
  );
}

export function SettingsScreen() {
  const { state, keepOrSay, say } = useStore();
  const openForm = useOpenForm();
  const { accounts, bank, link, online, bill } = state.pay;
  const save = (change: CommandInput<"savePay">, notice = text.saved) => keepOrSay("savePay", change, notice);
  const add = (
    <Button onClick={() => openForm({ kind: "payAccount" })} className="h-13 px-6 text-base">
      <Plus aria-hidden="true" />
      {text.upi.add}
    </Button>
  );

  async function copyBank() {
    if (!bank) return;
    try {
      await navigator.clipboard.writeText([`${text.bank.holder}: ${bank.holder}`, `${text.bank.account}: ${bank.account}`, `${text.bank.ifsc}: ${bank.ifsc}`].join("\n"));
      say(text.bank.copied);
    } catch {
      say(text.bank.copyFailed);
    }
  }

  return (
    <>
      <PageHeading title={text.title} lead={text.lead} />
      <SettingsTabs />
      <div className="mt-10 grid gap-12">
        <Section title={text.upi.title} lead={text.upi.lead} action={accounts.length > 0 && add}>
          {accounts.length === 0 ? (
            <Empty title={text.upi.empty} action={add}>
              {text.upi.emptyText}
            </Empty>
          ) : (
            <ul className="grid gap-4">
              {accounts.map((account) => (
                <Account key={account.id} account={account} />
              ))}
            </ul>
          )}
        </Section>

        <Section title={text.online.title} lead={text.online.lead}>
          <ul className={list}>
            <Choice label={text.online.cash} hint={text.online.cashText} checked={online.cash} onChange={() => save({ online: { ...online, cash: !online.cash } })} />
            <Choice label={text.online.upi} hint={text.online.upiText} checked={online.upi} onChange={() => save({ online: { ...online, upi: !online.upi } })} />
          </ul>
        </Section>

        <Section title={text.link.title} lead={text.link.lead}>
          {link ? (
            <div className="border-y border-border py-4">
              <p className="font-medium">{link.company}</p>
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="wrap-anywhere inline-flex min-h-11 items-center text-brand underline underline-offset-4">
                {link.url}
              </a>
              <div className="-ml-4 flex flex-wrap">
                <Button variant="ghost" size="sm" onClick={() => openForm({ kind: "payLink" })}>
                  {text.edit}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => save({ link: null }, text.link.removed)}>
                  {text.remove}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => openForm({ kind: "payLink" })} className="h-13 px-6 text-base">
              <Plus aria-hidden="true" />
              {text.link.add}
            </Button>
          )}
        </Section>

        <Section title={text.bank.title} lead={text.bank.lead}>
          {bank ? (
            <div>
              <dl className={`${list} tabular-nums`}>
                {(["holder", "account", "ifsc"] as const).map((key) => (
                  <div key={key} className="flex justify-between gap-5 py-3">
                    <dt className="text-muted-foreground">{text.bank[key]}</dt>
                    <dd className="wrap-anywhere text-right font-medium">{bank[key]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap gap-x-1 gap-y-2">
                <Button variant="outline" onClick={copyBank}>
                  <Copy aria-hidden="true" />
                  {text.bank.copy}
                </Button>
                <Button variant="ghost" onClick={() => openForm({ kind: "bank" })}>
                  {text.edit}
                </Button>
                <Button variant="ghost" onClick={() => save({ bank: null, bill: { ...bill, bank: false } }, text.bank.removed)}>
                  {text.remove}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => openForm({ kind: "bank" })} className="h-13 px-6 text-base">
              <Plus aria-hidden="true" />
              {text.bank.add}
            </Button>
          )}
        </Section>

        <Section title={text.bill.title} lead={text.bill.lead}>
          <ul className={list}>
            <Choice label={text.bill.qr} checked={bill.qr} onChange={() => save({ bill: { ...bill, qr: !bill.qr } })} />
            <Choice label={text.bill.bank} hint={bank ? undefined : text.bill.bankNone} checked={bill.bank && bank !== null} onChange={() => (bank ? save({ bill: { ...bill, bank: !bill.bank } }) : openForm({ kind: "bank" }))} />
          </ul>
        </Section>

        <Section title={text.companies.title} lead={text.companies.badge}>
          <p className="text-pretty">{text.companies.text}</p>
          <p className="mt-3 text-pretty text-muted-foreground">{text.companies.keys}</p>
        </Section>
      </div>
    </>
  );
}
