import { Check } from "lucide-react";
import { content } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { stock, vendors, shops, orders, title } = content.features;

const h3 = "font-display text-3xl leading-[1.1] tracking-[-0.015em] sm:text-[2.6rem]";
const text = "mt-4 max-w-lg text-pretty leading-relaxed text-muted-foreground sm:text-lg";

const SampleTag = ({ className }: { className?: string }) => <span className={cn("text-xs text-muted-foreground", className)}>{content.sample}</span>;

function Stock() {
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
      <div className="rise">
        <h3 className={h3}>{stock.title}</h3>
        <p className={text}>{stock.text}</p>
        <ul className="mt-6 space-y-3">
          {stock.points.map((point) => (
            <li key={point} className="flex gap-3">
              <Check className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div className="rise self-center">
        <div className="flex items-baseline justify-between border-b-2 border-foreground pb-3">
          <p className="font-semibold">{stock.boardTitle}</p>
          <SampleTag />
        </div>
        <ul>
          {stock.items.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-4 border-b border-border py-5">
              <div>
                <p className="text-lg font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">{item.detail}</p>
              </div>
              <p
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold tabular-nums",
                  item.tone === "low" ? "bg-sand-200 text-cobalt-950" : "bg-cobalt-200 text-cobalt-950",
                )}
              >
                {item.value}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Vendors() {
  return (
    <div className="grid items-center gap-10 rounded-3xl bg-sand-200 px-5 py-10 text-cobalt-950 sm:p-14 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
      {/* A printed purchase order. */}
      <div className="paper rise order-last bg-white p-5 shadow-xl shadow-sand-700/20 sm:-rotate-1 sm:p-8 lg:order-none">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-2xl">{vendors.po}</p>
            <p className="mt-1 text-sm tabular-nums text-muted-foreground">
              {vendors.number}, {vendors.vendor}
            </p>
          </div>
          <SampleTag />
        </div>
        <table className="mt-6 w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-y border-foreground">
              <th className="py-2 font-semibold">{vendors.columns.item}</th>
              <th className="py-2 pl-3 text-right font-semibold">{vendors.columns.ordered}</th>
              <th className="py-2 pl-3 text-right font-semibold">{vendors.columns.received}</th>
            </tr>
          </thead>
          <tbody>
            {vendors.rows.map((row) => (
              <tr key={row.item} className="border-b border-border">
                <td className="py-3">{row.item}</td>
                <td className="whitespace-nowrap py-3 pl-3 text-right">{row.ordered}</td>
                <td className="whitespace-nowrap py-3 pl-3 text-right">{row.received}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <p className="text-sm font-semibold text-sand-700">{vendors.status}</p>
          <p className="text-right">
            <span className="block text-xs text-muted-foreground">{vendors.dueLabel}</span>
            <span className="text-xl font-semibold tabular-nums">{formatPaise(vendors.due)}</span>
          </p>
        </div>
      </div>
      <div>
        <h3 className={h3}>{vendors.title}</h3>
        <p className={cn(text, "text-cobalt-950/85")}>{vendors.text}</p>
      </div>
    </div>
  );
}

function Shops() {
  return (
    <div className="rise">
      <div className="grid gap-x-20 lg:grid-cols-2 lg:items-end">
        <h3 className={h3}>{shops.title}</h3>
        <p className={text}>{shops.text}</p>
      </div>
      {/* The route goods take between two shops: down the page on a phone, across it on a wide screen. */}
      <div className="mt-10 flex flex-col gap-4 sm:mt-14 md:flex-row md:items-center md:gap-6">
        <p className="font-display text-2xl sm:text-3xl">{shops.from}</p>
        <ol className="relative flex flex-1 flex-col gap-5 border-l-2 border-brand py-2 pl-6 md:flex-row md:justify-around md:gap-0 md:border-l-0 md:border-t-2 md:py-0 md:pl-0">
          {shops.steps.map((step) => (
            <li key={step.label} className="relative md:pt-5 md:text-center">
              <span
                aria-hidden="true"
                className="absolute -left-[1.95rem] top-1.5 size-3 rounded-full bg-brand ring-4 ring-background md:-top-[0.45rem] md:left-1/2 md:-translate-x-1/2"
              />
              <span className="text-sm text-muted-foreground">{step.label}</span>{" "}
              <span className="text-lg font-semibold tabular-nums md:block">{step.value}</span>
            </li>
          ))}
        </ol>
        <p className="font-display text-2xl sm:text-3xl">{shops.to}</p>
      </div>
      <p className="mt-5 text-sm text-muted-foreground md:text-center">
        {content.sample}: {shops.item}. <span className="font-semibold text-notice">{shops.difference}</span>
      </p>
    </div>
  );
}

function Orders() {
  return (
    <div className="grid gap-10 border-t border-border pt-16 sm:pt-24 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
      <div className="rise">
        <h3 className={h3}>{orders.title}</h3>
        <p className={text}>{orders.text}</p>
      </div>
      <div className="rise">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold tabular-nums">{orders.order}</p>
            <p className="text-sm text-muted-foreground">
              {content.sample}: {orders.detail}
            </p>
          </div>
          <p className="text-2xl font-semibold tabular-nums">{formatPaise(orders.total)}</p>
        </div>
        <ol className="mt-6">
          {orders.steps.map((step, index) => {
            const current = index === orders.current;
            return (
              <li
                key={step}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex items-center gap-4 px-5 py-3.5",
                  current ? "rounded-2xl bg-cobalt-700 text-lg font-semibold text-white" : index < orders.current ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className={cn("flex size-6 items-center justify-center rounded-full border-2", current ? "border-white" : index < orders.current ? "border-brand bg-brand text-brand-foreground" : "border-border")}>
                  {index < orders.current && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
                  {current && <span className="size-2 rounded-full bg-white" />}
                </span>
                {step}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-32">
      <h2 className="max-w-3xl font-display text-4xl leading-[1.05] tracking-[-0.025em] sm:text-6xl">{title}</h2>
      <div className="mt-16 space-y-20 sm:mt-24 sm:space-y-32">
        <Stock />
        <Vendors />
        <Shops />
        <Orders />
      </div>
    </section>
  );
}
