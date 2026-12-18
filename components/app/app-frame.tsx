"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChartColumn, ChartLine, ChevronDown, ClipboardList, Ellipsis, ExternalLink, Globe, House, NotebookPen, Package, ShoppingBag, ReceiptText, Settings, Store, Truck, Users, type LucideIcon } from "lucide-react";
import { AiMark } from "@/components/app/ai/ai-parts";
import { LogOut } from "@/components/app/log-out";
import { useOpenForm } from "@/components/app/open-form";
import { OrderAlert } from "@/components/app/orders/order-alert";
import { FormsProvider } from "@/components/app/forms";
import { StoreProvider, useStore } from "@/components/app/store";
import { Awning } from "@/components/awning";
import { ThemeToggle } from "@/components/theme-toggle";
import { Dialog } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL } from "@/lib/inventory/model";
import { TimeZoneDialog } from "@/components/app/time-zone-dialog";
import { ToolDialog, ToolList, ToolRail, type ToolKey } from "@/components/app/tools/tools";
import { formatLongDate, formatTime, placeOf, timeZoneNow } from "@/lib/inventory/time";
import type { Business } from "@/lib/server/business";
import { cn } from "@/lib/utils";

const { nav } = appText;
type NavItem = { href: string; label: string; Icon: LucideIcon };
const HOME: NavItem = { href: "/dashboard", label: nav.home, Icon: House };
const ORDERS: NavItem = { href: "/dashboard/orders", label: nav.orders, Icon: ShoppingBag };
const PRODUCTS: NavItem = { href: "/dashboard/products", label: nav.products, Icon: Package };
const SELL: NavItem = { href: "/dashboard/sale", label: nav.sell, Icon: ReceiptText };
const STOCK: NavItem = { href: "/dashboard/stock", label: nav.stock, Icon: ClipboardList };
const MORE: NavItem[] = [
  STOCK,
  { href: "/dashboard/customers", label: nav.customers, Icon: NotebookPen },
  { href: "/dashboard/analytics", label: nav.analytics, Icon: ChartLine },
  { href: "/dashboard/reports", label: nav.reports, Icon: ChartColumn },
  { href: "/dashboard/online", label: nav.online, Icon: Globe },
  { href: "/dashboard/vendors", label: nav.vendors, Icon: Truck },
  { href: "/dashboard/shops", label: nav.shops, Icon: Store },
  { href: "/dashboard/staff", label: nav.staff, Icon: Users },
  { href: "/dashboard/settings", label: nav.settings, Icon: Settings },
];
const ALL_ITEMS = [HOME, SELL, ORDERS, PRODUCTS, ...MORE];

const isCurrent = (pathname: string, href: string) => (href === HOME.href ? pathname === href : pathname.startsWith(href));

/** How many online orders wait for an answer. */
function NewOrders({ className }: { className?: string }) {
  const { state, scope } = useStore();
  const count = state.webOrders.filter((order) => order.status === "new" && (scope === ALL || order.shopId === scope)).length;
  if (!count) return null;
  return (
    <span className={cn("flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1.5 text-xs font-semibold leading-none tabular-nums text-white", className)}>
      {count}
      <span className="sr-only"> {appText.webOrders.status.new}</span>
    </span>
  );
}

function ShopSwitcher({ id }: { id: string }) {
  const { state, scope, setScope } = useStore();
  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {appText.chooseShop}
      </label>
      <select
        id={id}
        value={scope}
        onChange={(event) => setScope(event.target.value)}
        className="h-11 w-full cursor-pointer appearance-none truncate rounded-full border border-white/35 bg-cobalt-900 pl-4 pr-10 text-sm font-medium text-white"
      >
        <option value={ALL}>{appText.allShops}</option>
        {state.shops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-white/80" />
    </div>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  const { business } = useStore();
  const openForm = useOpenForm();
  return (
    <div className="dark sticky top-0 hidden h-dvh flex-col bg-cobalt-950 text-white lg:flex print:hidden">
      <p className="px-6 pb-4 pt-5 font-display text-2xl leading-tight text-sand-200">{business}</p>
      <Awning size="trim" />
      <div className="px-4 pt-5">
        <ShopSwitcher id="shop-switcher-wide" />
        <button type="button" aria-haspopup="dialog" onClick={() => openForm({ kind: "ask" })} className="mt-2.5 flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-sand-200 text-sm font-semibold text-cobalt-950 hover:bg-sand-200/90">
          <AiMark className="size-4" />
          {appText.ai.ask.open}
        </button>
      </div>
      <nav aria-label={nav.label} className="mt-3 flex-1 overflow-y-auto px-4">
        <ul className="space-y-0.5 [@media(max-height:860px)]:space-y-0">
          {ALL_ITEMS.map(({ href, label, Icon }) => {
            const current = isCurrent(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={cn("flex min-h-10 items-center [@media(max-height:860px)]:min-h-8.5 gap-3.5 rounded-xl px-4", current ? "bg-white font-semibold text-cobalt-950" : "text-white/85 hover:bg-white/10 hover:text-white")}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {label}
                  {href === ORDERS.href && <NewOrders className="ml-auto" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center justify-between border-t border-white/15 p-4">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-white/85 hover:text-white">
          <ExternalLink className="size-4" aria-hidden="true" />
          {nav.site}
        </Link>
        <ThemeToggle className="rounded-full border-transparent bg-transparent" />
      </div>
      <LogOut className="mx-4 mb-4 text-white/85 hover:bg-white/10 hover:text-white" />
    </div>
  );
}

function TopBar() {
  const { business } = useStore();
  const openForm = useOpenForm();
  return (
    <header className="dark sticky top-0 z-30 bg-cobalt-950 text-white lg:hidden print:hidden">
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 px-4 py-2.5">
        <p className="truncate font-display text-xl text-sand-200">{business}</p>
        <button type="button" aria-haspopup="dialog" aria-label={appText.ai.ask.open} onClick={() => openForm({ kind: "ask" })} className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-sand-200 text-cobalt-950">
          <AiMark className="size-5" />
        </button>
        <div className="w-34">
          <ShopSwitcher id="shop-switcher-phone" />
        </div>
      </div>
      <Awning size="trim" className="absolute inset-x-0 top-full" />
    </header>
  );
}

const tabClass = (current: boolean) =>
  cn("flex min-h-16 w-full cursor-pointer flex-col items-center justify-center gap-1 text-xs", current ? "font-semibold text-brand" : "text-muted-foreground");

function BottomBar({ pathname, onTool }: { pathname: string; onTool: (tool: ToolKey) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav aria-label={nav.label} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {[HOME, ORDERS, SELL, PRODUCTS].map((item) => {
            const { href, label, Icon } = item;
            const current = isCurrent(pathname, href);
            return (
              <li key={href}>
                <Link href={href} aria-current={current ? "page" : undefined} className={tabClass(current)}>
                  <span className={cn("relative flex h-7 items-center justify-center", item === SELL && "w-12 rounded-full bg-brand text-brand-foreground")}>
                    <Icon className="size-5" aria-hidden="true" />
                    {item === ORDERS && <NewOrders className="absolute -top-1 left-3" />}
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={tabClass(MORE.some((item) => isCurrent(pathname, item.href)))}>
              <span className="flex h-7 items-center">
                <Ellipsis className="size-5" aria-hidden="true" />
              </span>
              {nav.more}
            </button>
          </li>
        </ul>
      </nav>
      {open && (
        <Dialog title={nav.more} onClose={() => setOpen(false)}>
          <ul className="mt-4 divide-y divide-border border-y border-border text-lg">
            {[...MORE, { href: "/", label: nav.site, Icon: ExternalLink }].map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} onClick={() => setOpen(false)} className="flex min-h-14 items-center gap-4">
                  <Icon className="size-5 text-brand" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <ToolList
            onOpen={(tool) => {
              setOpen(false);
              onTool(tool);
            }}
          />
          <div className="mt-4 flex items-center justify-between">
            <ThemeToggle className="rounded-full" />
            <LogOut />
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Shown while the login is checked and the business opens. */
export function Opening() {
  return (
    <div role="status" className="grid min-h-dvh content-center justify-items-center gap-8 px-6">
      <div className="w-64 animate-pulse motion-reduce:animate-none">
        <div className="mx-auto h-9 w-40 rounded-t-xl bg-cobalt-950" />
        <Awning size="short" />
      </div>
      <p className="text-muted-foreground">{appText.loading}</p>
    </div>
  );
}

const subscribe = () => () => {};

const MINUTE = 60_000;

/** Today's day, date and time in India. It changes exactly when the minute does. */
function Clock() {
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), MINUTE - (Date.now() % MINUTE));
    // A phone stops timers while the screen is off, so look again when the owner comes back.
    const wake = () => setNow(Date.now());
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [now]);
  const at = new Date(now).toISOString();
  return (
    <>
      <button
        type="button"
        onClick={() => setPicking(true)}
        aria-label={`${formatLongDate(at)}, ${formatTime(at)}, ${placeOf(timeZoneNow())}. ${appText.timeZone.change}`}
        className="-mx-3 -my-1.5 flex min-h-11 cursor-pointer flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 rounded-full px-3 py-1.5 font-medium tabular-nums hover:bg-cobalt-950/[0.07] focus-visible:outline-2 focus-visible:outline-cobalt-950"
      >
        <time dateTime={at}>{formatLongDate(at)}</time>
        <span aria-hidden="true" className="h-4 border-l border-cobalt-950/35" />
        <span className="font-semibold">{formatTime(at)}</span>
        <span className="flex items-center gap-1 text-cobalt-950/75">
          <Globe className="size-3.5" aria-hidden="true" />
          {placeOf(timeZoneNow())}
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </span>
      </button>
      {picking && <TimeZoneDialog onClose={() => setPicking(false)} />}
    </>
  );
}

const TopStrip = () => (
  <div className="flex justify-center bg-sand-200 px-4 py-3 text-sm text-cobalt-950 sm:justify-start sm:px-8 print:hidden">
    <Clock />
  </div>
);

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [tool, setTool] = useState<ToolKey | null>(null);
  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)_6rem] print:block">
      <Sidebar pathname={pathname} />
      <TopBar />
      <div className="min-w-0">
        <TopStrip />
        <main id="main" className="mx-auto max-w-5xl px-4 pb-36 pt-7 sm:px-8 lg:pb-20 lg:pt-12 print:p-0">
          {children}
        </main>
      </div>
      <ToolRail onOpen={setTool} />
      <BottomBar pathname={pathname} onTool={setTool} />
      {tool && <ToolDialog tool={tool} onClose={() => setTool(null)} />}
      <OrderAlert />
    </div>
  );
}

/** The owner app around every screen. It is drawn in the browser only, because times and the chosen shop are known there. */
export function AppFrame({ business, children }: { business: Business; children: ReactNode }) {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!inBrowser) return <Opening />;
  return (
    <StoreProvider first={business}>
      <FormsProvider>
        <Frame>{children}</Frame>
      </FormsProvider>
    </StoreProvider>
  );
}
