"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { PageHeading, sectionTitle } from "@/components/app/parts";
import { SettingsTabs } from "@/components/app/settings/settings-tabs";
import { lookForPayments, usePlanPayment } from "@/components/app/settings/use-plan-payment";
import { useStore } from "@/components/app/store";
import { PlanColumns } from "@/components/plan-columns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, FormError } from "@/components/ui/field";
import { appText, content } from "@/data/content";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { MOST_STORES, PERIOD_DAYS, PLANS, RENEW_DAYS, currentPlan, limitsOf, monthlyPrice, quote, tooMuchFor, usageOf, type Limits, type PlanId } from "@/lib/plans";

const { plan: text } = appText;
const { plans } = content;
type PaidPlan = Exclude<PlanId, "free">;

/** "2 stores × ₹299". */
const sum = (plan: PlanId, stores: number) => `${stores} ${stores === 1 ? text.store : text.stores} × ${formatPaise(PLANS[plan].price)}`;
const roundButton = "inline-flex size-12 cursor-pointer items-center justify-center rounded-full border border-foreground/45 hover:bg-foreground/[0.07] disabled:cursor-default disabled:opacity-40";

/** How many stores, what it costs now, and then Razorpay. */
function PayDialog({ plan, pay, onClose }: { plan: PaidPlan; pay: ReturnType<typeof usePlanPayment>["pay"]; onClose: () => void }) {
  const { state } = useStore();
  const current = currentPlan(state);
  const used = usageOf(state);
  const isCurrent = current.plan === plan;
  const canRenew = quote(state, plan, current.stores).ok;
  const [stores, setStores] = useState(() => Math.min(MOST_STORES, Math.max(used.stores, isCurrent && !canRenew ? current.stores + 1 : current.stores)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = quote(state, plan, stores);
  const over = tooMuchFor(plan, stores, state);
  const until = current.until ? formatDate(current.until) : "";

  async function go() {
    setBusy(true);
    setError(await pay(plan, stores, onClose));
    setBusy(false);
  }
  return (
    <Dialog title={isCurrent ? `${text.changeTitle} ${plans.items[plan].name}` : `${text.chooseTitle} ${plans.items[plan].name}`} onClose={onClose}>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p id="plan-stores" className="font-medium">
          {text.howMany}
        </p>
        <div role="group" aria-labelledby="plan-stores" className="flex items-center gap-2">
          <button type="button" aria-label={text.fewer} disabled={stores <= used.stores} onClick={() => setStores(stores - 1)} className={roundButton}>
            <Minus className="size-5" aria-hidden="true" />
          </button>
          <output className="min-w-12 text-center font-display text-4xl leading-none tabular-nums">{stores}</output>
          <button type="button" aria-label={text.more} disabled={stores >= MOST_STORES} onClick={() => setStores(stores + 1)} className={roundButton}>
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {used.stores > 1 && stores === used.stores && <p className="mt-2 text-sm text-muted-foreground">{text.youHave.replace("{count}", String(used.stores))}</p>}

      <div className="mt-5 border-t border-border pt-5" aria-live="polite">
        {price.ok ? (
          <>
            <p className="font-medium">{text.youPay}</p>
            <p className="mt-1 font-display text-5xl leading-tight tabular-nums">
              {formatPaise(price.amount)} <span className="font-sans text-base">{text.forDays.replace("{days}", String(PERIOD_DAYS))}</span>
            </p>
            <dl className="mt-3 grid gap-1.5 tabular-nums text-muted-foreground">
              <div className="flex justify-between gap-4">
                <dt>{sum(plan, stores)}</dt>
                <dd>{formatPaise(price.price)}</dd>
              </div>
              {price.credit > 0 && (
                <div className="flex justify-between gap-4">
                  <dt>{text.credit}</dt>
                  <dd>−{formatPaise(price.credit)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt>{text.newEnd}</dt>
                <dd>{formatDate(price.until)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="text-pretty">{text[price.why].replace("{date}", until).replace("{days}", String(RENEW_DAYS))}</p>
        )}
      </div>
      {over.length > 0 && (
        <div className="mt-5 rounded-2xl bg-sand-200 p-4 text-cobalt-950">
          <p className="font-semibold">{text.over}</p>
          <ul className="mt-1.5 tabular-nums">
            {over.map((key) => (
              <li key={key}>
                {text.usage[key]}: {used[key]} {text.of} {PLANS[plan].limits[key]}
              </li>
            ))}
          </ul>
          <p className="mt-1.5">{text.overKeep}</p>
        </div>
      )}
      <p className="mt-5 text-pretty text-sm text-muted-foreground">
        {text.safe} {text.noAuto}
      </p>
      <FormError message={error} />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={go} disabled={busy || !price.ok} className="h-13 flex-1 text-base">
          {busy ? text.wait : price.ok ? `${text.pay} ${formatPaise(price.amount)}` : text.pay}
        </Button>
        <DialogCancel />
      </div>
    </Dialog>
  );
}

export function PlanScreen() {
  const { state, refresh } = useStore();
  const { note, pay } = usePlanPayment();
  const [choosing, setChoosing] = useState<PaidPlan | null>(null);
  const current = currentPlan(state);
  const { plan, stores, until } = current;
  const limits = limitsOf(current);
  const used = usageOf(state);
  const ended = plan === "free" ? state.planUntil : null;

  useEffect(() => {
    void lookForPayments().then((started) => {
      if (started) void refresh();
    });
  }, [refresh]);

  return (
    <>
      <PageHeading title={appText.settings.title} lead={text.lead} />
      <SettingsTabs />
      <div role="status">{note && <p className="mt-6 rounded-2xl bg-sand-200 p-4 text-pretty font-medium text-cobalt-950">{note}</p>}</div>
      <section className="mt-8 grid gap-x-14 gap-y-7 rounded-3xl bg-cobalt-50 p-5 sm:p-8 lg:grid-cols-2 dark:bg-card">
        <div>
          <h2 className="font-medium">{text.now}</h2>
          <p className="mt-1 font-display text-5xl leading-none text-brand sm:text-6xl">{plans.items[plan].name}</p>
          {plan === "free" ? (
            <p className="mt-4">{text.noCost}</p>
          ) : (
            <>
              <p className="mt-4 tabular-nums">
                <strong className="font-semibold">
                  {formatPaise(monthlyPrice(plan, stores))} {text.amount}
                </strong>{" "}
                ({sum(plan, stores)})
              </p>
              <p className="mt-1">
                {text.until} <strong className="font-semibold">{until && formatDate(until)}</strong>
              </p>
              <Button onClick={() => setChoosing(plan)} className="mt-5 h-13 px-6 text-base">
                {text.change}
              </Button>
            </>
          )}
          {ended && (
            <p className="mt-3 text-pretty">
              {text.ended} <strong className="font-semibold">{formatDate(ended)}</strong>. {text.endedText}
            </p>
          )}
        </div>
        <div>
          <h2 className="font-medium">{text.used}</h2>
          <dl className="mt-2 divide-y divide-border border-y border-border tabular-nums">
            {(Object.keys(limits) as (keyof Limits)[]).map((key) => (
              <div key={key} className="flex justify-between gap-5 py-2.5">
                <dt>{text.usage[key]}</dt>
                <dd>
                  <strong className="font-semibold">{used[key]}</strong> {limits[key] === null ? `(${text.noLimit})` : `${text.of} ${limits[key]}`}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <p className="mt-4 text-pretty text-muted-foreground">{text.noAuto}</p>
      <h2 className={`${sectionTitle} mb-5 mt-12`}>{text.all}</h2>
      <PlanColumns
        strong={plan}
        action={(id) =>
          id === plan ? (
            <p className="flex h-13 items-center justify-center rounded-full bg-white/15 font-semibold">{text.current}</p>
          ) : id === "free" ? (
            <p className="text-pretty text-muted-foreground">{text.freeLater}</p>
          ) : (
            <Button variant="outline" onClick={() => setChoosing(id)} className="h-13 w-full border-foreground/45 text-base">
              {text.choose} {plans.items[id].name}
            </Button>
          )
        }
      />
      {choosing && <PayDialog plan={choosing} pay={pay} onClose={() => setChoosing(null)} />}
    </>
  );
}
