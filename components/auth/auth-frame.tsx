import Link from "next/link";
import type { ReactNode } from "react";
import { Awning } from "@/components/awning";
import { Goods, type Good } from "@/components/goods";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { content } from "@/data/content";
import type { ShopType } from "@/lib/auth-schema";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export type ShopPreview = { name: string; slug: string; code?: string; type?: ShopType };

/** Shown beside the forms of people who already have a shop. */
export const SAMPLE_SHOP = { name: content.hero.shopName, slug: "sharma-general-store", code: "k7m2qx", type: "kirana" } as const;

/** What stands on the two shelves for each kind of shop. */
const STOCK: Record<ShopType, [Good, Good, Good, Good, Good, Good]> = {
  kirana: ["rice", "oil", "soap", "jar", "rice", "oil"],
  stationery: ["notebook", "pencils", "notebook", "pencils", "notebook", "gift"],
  clothing: ["shirt", "kurta", "shirt", "kurta", "shirt", "kurta"],
  electronics: ["headphones", "bulb", "headphonesWired", "bulb", "headphonesWired", "headphones"],
  hardware: ["hammer", "paint", "bulb", "paint", "bulb", "hammer"],
  gifts: ["gift", "mug", "gift", "mug", "gift", "mug"],
  other: ["rice", "shirt", "headphones", "notebook", "mug", "bottle"],
};

const boardClass = "mx-auto w-fit max-w-[88%] truncate rounded-t-2xl bg-cobalt-950 font-display text-sand-200";

/** The shop's board and awning alone, for small screens. */
export function ShopBoard({ name }: { name: string }) {
  return (
    <div aria-hidden="true" className="mb-8 lg:hidden">
      <p className={cn(boardClass, "px-6 pb-1.5 pt-2.5 text-2xl")}>{name.trim() || content.auth.boardFallback}</p>
      <Awning size="short" />
    </div>
  );
}

function Facade({ shop }: { shop: ShopPreview }) {
  const goods = STOCK[shop.type ?? "other"];
  return (
    <div className="mx-auto w-full max-w-xl">
      <p className={cn(boardClass, "px-10 pb-3 pt-4 text-4xl")}>{shop.name.trim() || content.auth.boardFallback}</p>
      <Awning className="-mx-5" />
      <div className="shop-wall -mt-12 pt-20">
        {[goods.slice(0, 3), goods.slice(3)].map((shelf, row) => (
          <div key={row} className="pt-6">
            <ul className="flex items-end justify-around px-8">
              {shelf.map((good, index) => (
                <li key={`${good}-${index}`} className="entry-in flex">
                  <Goods name={good} className="h-[min(7rem,13vh)] w-auto" />
                </li>
              ))}
            </ul>
            <div className="h-5 border-t-4 border-sand-200 bg-sand-300 shadow-[0_16px_20px_-8px_rgb(0_0_0/0.55)]" />
          </div>
        ))}
        <div className="mt-10 bg-cobalt-950 px-6 py-6 text-center text-sm text-white">
          {new URL(SITE.url).host}/{shop.code ?? content.auth.codePlace}/<span className="font-semibold text-sand-200">{shop.slug || "your-shop"}</span>
        </div>
      </div>
    </div>
  );
}

/** Form on the left. On wide screens, the visitor's own shop stands on the right and changes as they type. */
export function AuthFrame({ shop, children }: { shop: ShopPreview; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex min-w-0 flex-col px-4 py-3 sm:px-8">
        <header className="flex h-14 items-center justify-between">
          <Link href="/" aria-label={content.nav.home} className="flex min-h-11 items-center rounded-md">
            <Logo />
          </Link>
          <ThemeToggle className="rounded-full border-transparent bg-transparent" />
        </header>
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 sm:py-12">
          {children}
        </main>
      </div>
      <aside aria-hidden="true" className="sticky top-0 hidden h-dvh flex-col justify-end overflow-hidden bg-sand-200 px-14 lg:flex dark:bg-muted">
        <Facade shop={shop} />
      </aside>
    </div>
  );
}
