import { cacheLife } from "next/cache";
import { Logo } from "@/components/logo";
import { content } from "@/data/content";
import { PARENT, PRIVACY_URL, SITE, TERMS_URL } from "@/lib/site";

const { footer, nav } = content;
const linkClass = "inline-flex min-h-11 items-center text-white/85 underline-offset-4 hover:text-white hover:underline";

const COMPANY = [
  { label: PARENT.name, href: PARENT.url },
  { label: footer.about_link, href: `${PARENT.url}/about` },
  { label: footer.products, href: `${PARENT.url}/#products` },
];
const LEGAL = [
  { label: footer.privacy, href: PRIVACY_URL },
  { label: footer.terms, href: TERMS_URL },
];

function ParentLink({ label, href }: { label: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={linkClass}>
      {label}
      <span className="sr-only"> {content.newTab}</span>
    </a>
  );
}

export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  // Cached, so the year is refreshed daily while the page stays static.
  const year = new Date().getFullYear();

  return (
    <footer className="dark overflow-hidden bg-cobalt-950 text-white">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-8">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo />
            <p className="mt-6 max-w-md font-display text-2xl leading-snug">{footer.about}</p>
            <p className="mt-5 flex flex-col items-start">
              <a href={`mailto:${SITE.email}`} className={linkClass}>
                {SITE.email}
              </a>
              <a href={`tel:${SITE.phone}`} className={linkClass}>
                {SITE.phoneDisplay}
              </a>
            </p>
          </div>
          <nav aria-label={footer.product}>
            <h2 className="text-sm text-white/70">{footer.product}</h2>
            <ul className="mt-2">
              {nav.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={linkClass}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label={footer.company}>
            <h2 className="text-sm text-white/70">{footer.company}</h2>
            <ul className="mt-2">
              {COMPANY.map((link) => (
                <li key={link.href}>
                  <ParentLink {...link} />
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-14 flex flex-col justify-between gap-x-8 border-t border-white/15 pt-4 text-sm text-white/75 md:flex-row md:items-center">
          <p>
            © {year} {SITE.fullName}. {footer.rights}
            <a href="/places/LICENSE.txt" className="mt-1 block w-fit text-white/65 hover:underline">
              {footer.places}
            </a>
          </p>
          <p className="flex gap-6">
            {LEGAL.map((link) => (
              <ParentLink key={link.href} {...link} />
            ))}
          </p>
        </div>
      </div>
      <p aria-hidden="true" className="pointer-events-none mt-8 h-[0.7em] select-none text-center font-display text-[27vw] font-light leading-[0.9] tracking-[-0.03em]">
        {SITE.name}
      </p>
    </footer>
  );
}
