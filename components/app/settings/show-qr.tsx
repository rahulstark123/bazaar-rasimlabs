"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { PayQr, QrPicture } from "@/components/pay-qr";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, Field } from "@/components/ui/field";
import { appText } from "@/data/content";
import { parseRupees } from "@/lib/money";
import type { PayAccount } from "@/lib/payments";

const { pay: text } = appText.settings;

/** The QR code large, to hold up to a customer or to print for the counter. The printed one has no amount. */
export function ShowQr({ account, onClose }: { account: PayAccount; onClose: () => void }) {
  const { business } = useStore();
  const [amount, setAmount] = useState("");
  const paise = amount ? parseRupees(amount) : 0;
  return (
    <Dialog title={appText.settings.upi.show} onClose={onClose}>
      <div className="mt-4">
        <PayQr accounts={[account]} paise={paise ?? 0} />
      </div>
      <div className="mt-6 grid gap-5">
        <Field
          id="qr-amount"
          inputMode="decimal"
          autoComplete="off"
          prefix="₹"
          optional
          label={text.amount}
          hint={text.amountHint}
          error={paise === null ? appText.errors.money : undefined}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="tabular-nums"
        />
        <Button variant="outline" onClick={() => window.print()} className="h-13 text-base">
          <Printer aria-hidden="true" />
          {text.print}
        </Button>
      </div>
      {createPortal(
        <div className="print-only">
          <div className="mx-auto max-w-lg bg-white pt-10 text-center text-black">
            <p className="font-display text-5xl leading-tight">{business}</p>
            <p className="mt-6 text-3xl font-semibold">{text.scan}</p>
            <QrPicture account={account} className="mx-auto mt-6 w-[11cm] rounded-none border-0" />
            <p className="wrap-anywhere mt-6 text-2xl font-semibold">{account.upi}</p>
            <p className="mt-1 text-xl">{account.name}</p>
            <p className="mt-6 text-lg">{text.any}</p>
          </div>
        </div>,
        document.body,
      )}
    </Dialog>
  );
}
