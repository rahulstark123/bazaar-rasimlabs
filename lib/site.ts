import { content } from "@/data/content";

export const PARENT = { name: "Rasim Labs", url: "https://www.rasimlabs.store" };

export const SITE = {
  /** Short name, only for the logo. */
  name: "Bazaar",
  /** "Bazaar" is a common word, so titles, share text and search data use the full name. */
  fullName: `Bazaar by ${PARENT.name}`,
  /** Set NEXT_PUBLIC_SITE_URL to override. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bazaar.rasimlabs.store").replace(/\/$/, ""),
  email: "rasimlabs@zohomail.in",
  phone: "+919110062950",
  phoneDisplay: "+91 91100 62950",
  title: "Inventory Management Software and Online Store for Shops",
  description:
    "Bazaar by Rasim Labs is inventory management software for shops of every size in India. Manage stock, vendors and branches, and open an online store for your shop.",
  locale: "en_IN",
};

export const TERMS_URL = `${PARENT.url}/terms`;
export const PRIVACY_URL = `${PARENT.url}/privacy`;

/** Opens the visitor's email app with the early access request filled in. */
export const EARLY_ACCESS_HREF = `mailto:${SITE.email}?subject=${encodeURIComponent(content.closing.mailSubject)}&body=${encodeURIComponent(content.closing.mailBody)}`;
