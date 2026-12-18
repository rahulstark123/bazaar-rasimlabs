import type { Metadata } from "next";
import { DesignPicker } from "@/components/design-picker";
import { Features } from "@/components/features";
import { Hero } from "@/components/hero";
import { PlanColumns } from "@/components/plan-columns";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StockDemo } from "@/components/stock-demo";
import { Button } from "@/components/ui/button";
import { content } from "@/data/content";
import { EARLY_ACCESS_HREF, SITE } from "@/lib/site";
import { landingJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const { demo, designs, shops, start, price, faq, closing } = content;
const container = "mx-auto max-w-7xl px-4 sm:px-8";
const h2 = "font-display text-4xl leading-[1.05] tracking-[-0.025em] sm:text-6xl";

export default function LandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(landingJsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader />
      <main id="main">
        <Hero />

        <section id="live-stock" className={`${container} py-20 sm:py-28`}>
          <h2 className={`${h2} max-w-4xl`}>{demo.title}</h2>
          <p className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">{demo.lead}</p>
          <div className="mt-12">
            <StockDemo />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            {content.sample}. {demo.note}
          </p>
        </section>

        <Features />

        <section id="designs" className="dark bg-cobalt-950 py-24 text-white sm:py-32">
          <div className={container}>
            <h2 className={`${h2} max-w-4xl`}>{designs.title}</h2>
            <p className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-white/85">{designs.lead}</p>
            <DesignPicker />
          </div>
        </section>

        <section className={`${container} py-24 sm:py-32`}>
          <h2 className={h2}>{shops.title}</h2>
          <dl className="mt-12 border-t border-border sm:mt-16">
            {shops.items.map((shop) => (
              <div key={shop.name} className="grid gap-x-12 gap-y-1 border-b border-border py-5 sm:grid-cols-[1fr_1.4fr] sm:items-baseline sm:py-6">
                <dt className="font-display text-3xl sm:text-4xl">{shop.name}</dt>
                <dd className="text-pretty text-muted-foreground sm:text-lg">{shop.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-cobalt-50 py-24 sm:py-32 dark:bg-card">
          <div className={container}>
            <h2 className={`${h2} max-w-3xl`}>{start.title}</h2>
            <ol className="mt-12 grid gap-10 sm:mt-16 md:grid-cols-3 md:gap-8">
              {start.steps.map((step, index) => (
                <li key={step.title} className="rise flex gap-5 md:block">
                  <span aria-hidden="true" className="w-10 shrink-0 font-display text-6xl leading-none text-brand md:text-8xl">
                    {index + 1}
                  </span>
                  <div className="md:mt-6">
                    <h3 className="text-xl font-semibold">{step.title}</h3>
                    <p className="mt-2 text-pretty leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="price" className={`${container} py-24 sm:py-32`}>
          <h2 className={h2}>{price.title}</h2>
          <p className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">{price.text}</p>
          <div className="mt-12 sm:mt-16">
            <PlanColumns strong="pro" />
          </div>
          <ul className="mt-10 grid border-y border-border font-medium max-sm:divide-y max-sm:divide-border sm:grid-cols-3 sm:text-center sm:text-lg">
            {price.points.map((point) => (
              <li key={point} className="py-4">
                {point}
              </li>
            ))}
          </ul>
        </section>

        <section id="questions" className={`${container} grid gap-10 pb-24 sm:pb-32 lg:grid-cols-[1fr_1.6fr] lg:gap-20`}>
          <h2 className={h2}>{faq.title}</h2>
          <div className="border-t border-border">
            {faq.items.map((item) => (
              <details key={item.question} name="faq" className="border-b border-border">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-medium">
                  {item.question}
                  <span aria-hidden="true" className="relative size-4 shrink-0 text-brand">
                    <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-current" />
                    <span className="faq-plus-bar absolute inset-x-0 top-[calc(50%-1px)] h-0.5 rotate-90 bg-current transition-transform motion-reduce:transition-none" />
                  </span>
                </summary>
                <p className="max-w-2xl text-pretty pb-6 pr-10 leading-relaxed text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-sand-300 py-20 text-cobalt-950 sm:py-28">
          <div className={`${container} grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end`}>
            <h2 className="font-display text-5xl leading-none tracking-[-0.03em] sm:text-8xl">{closing.title}</h2>
            <div>
              <p className="text-pretty text-lg leading-relaxed">{closing.text}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button asChild size="lg" className="bg-cobalt-950 text-white hover:bg-cobalt-900">
                  <a href={EARLY_ACCESS_HREF}>{content.cta}</a>
                </Button>
                <a href={`tel:${SITE.phone}`} className="inline-flex min-h-11 items-center font-medium tabular-nums underline underline-offset-4">
                  {closing.call} {SITE.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
