import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { LANG, content } from "@/data/content";
import { SITE } from "@/lib/site";

const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"], display: "swap" });
const serif = Newsreader({ variable: "--font-serif", weight: ["300", "400"], subsets: ["latin"], display: "swap" });

const title = `${SITE.title} | ${SITE.fullName}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  title: { default: title, template: `%s | ${SITE.fullName}` },
  description: SITE.description,
  applicationName: SITE.fullName,
  openGraph: {
    type: "website",
    locale: SITE.locale,
    siteName: SITE.fullName,
    title,
    description: SITE.description,
  },
  twitter: { card: "summary_large_image", title, description: SITE.description },
};

export const viewport: Viewport = { themeColor: "#f9f9f7" };

/** Light is the default. Runs before first paint, so a saved dark choice applies without a flash. */
const themeScript = `(function(){try{if(localStorage.getItem('theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang={LANG} data-scroll-behavior="smooth" className={`${instrument.variable} ${serif.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <a
          href="#main"
          className="sr-only z-[60] rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {content.nav.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
