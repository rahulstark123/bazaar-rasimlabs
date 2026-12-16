/** First path parts the app needs, so no shop can take them. Add every new top-level route here. */
const RESERVED = new Set(
  (
    "about account admin api app apple-icon assets auth bazaar billing blog cart checkout contact customers dashboard demo docs favicon features " +
    "forgot-password help home icon images inventory legal login logout manifest new onboarding opengraph-image order orders pay pricing privacy " +
    "products public rasimlabs rasim-labs reports robots search security settings shop shops signin signup sitemap static status stock store " +
    "support terms track vendors verify www"
  ).split(" "),
);

export const SLUG_MAX = 40;

/** Turns a shop name into an address: "Sharma & Sons, Delhi" becomes "sharma-and-sons-delhi". Empty for names without Latin letters. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, "");
}

export const isSlug = (value: string) => value.length >= 3 && value.length <= SLUG_MAX && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

export const isReservedSlug = (value: string) => RESERVED.has(value);
