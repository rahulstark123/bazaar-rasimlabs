"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { encode } from "uqr";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { upiLink, type PayAccount } from "@/lib/payments";
import { cn } from "@/lib/utils";

const { pay: text } = appText.settings;

/** Always black on white with an empty edge, in dark mode too, because scanners need it. */
function Code({ value, label }: { value: string; label: string }) {
  const { data, size } = encode(value, { ecc: "M", border: 4 });
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : []))).join("");
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="block size-full">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

/** The QR code alone: the owner's own photo, or one made from the UPI ID with the amount inside. */
export function QrPicture({ account, paise = 0, note = "", className }: { account: Omit<PayAccount, "id" | "shopIds">; paise?: number; note?: string; className?: string }) {
  const label = text.qrOf.replace("{name}", account.name);
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-2xl border border-border bg-white", className)}>
      {account.photo ? <Image src={account.photo} alt={label} fill unoptimized className="object-contain" /> : <Code value={upiLink(account, paise, note)} label={label} />}
    </div>
  );
}

/** The QR code with who gets the money and how much. `forCustomer` words it for the person who pays. */
export function PayQr({ accounts, paise, note, forCustomer = false, children }: { accounts: PayAccount[]; paise: number; note?: string; forCustomer?: boolean; children?: ReactNode }) {
  const [chosen, setChosen] = useState("");
  const account = accounts.find((item) => item.id === chosen) ?? accounts[0];
  if (!account) return null;
  return (
    <div className="text-center">
      {accounts.length > 1 && !forCustomer && (
        <div role="radiogroup" aria-label={text.which} className="mb-4 flex flex-wrap justify-center gap-2 text-sm">
          {accounts.map((item) => (
            <ChoicePill key={item.id} type="radio" name="pay-account" checked={item === account} onChange={() => setChosen(item.id)}>
              {item.upi || item.name}
            </ChoicePill>
          ))}
        </div>
      )}
      <QrPicture account={account} paise={paise} note={note} className="mx-auto w-full max-w-60" />
      <p className="mt-3 font-semibold">
        {text.scan} {paise > 0 && <span className="tabular-nums">{formatPaise(paise)}</span>}
      </p>
      <p className="wrap-anywhere text-sm text-muted-foreground">{account.upi ? `${account.name}, ${account.upi}` : account.name}</p>
      {account.photo && paise > 0 && <p className="mt-1 text-sm font-medium tabular-nums">{(forCustomer ? text.youType : text.typeAmount).replace("{amount}", formatPaise(paise))}</p>}
      {children}
    </div>
  );
}
