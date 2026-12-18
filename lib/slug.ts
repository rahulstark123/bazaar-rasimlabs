export const SLUG_MAX = 40;

/** Turns a shop name into the end of its address: "Sharma & Sons, Delhi" becomes "sharma-and-sons-delhi". Empty for names without Latin letters. */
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

/** Without 0, 1, i, l and o, which are easy to mix up when someone reads the address aloud. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const CODE_LENGTH = 6;

/** A code always has a letter and a digit, so it can never be a page of Bazaar such as "signup". */
export const isShopCode = (value: string) => /^[a-z2-9]{6}$/.test(value) && /[a-z]/.test(value) && /\d/.test(value);

/** Six letters and digits that make each shop's address the only one, like k7m2qx. More than 800 million are possible. */
export function newShopCode(): string {
  const all = LETTERS + DIGITS;
  // Bytes from 248 up are left out, so every letter is equally likely (248 is 8 times 31).
  for (;;) {
    const picks = [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))].filter((byte) => byte < all.length * 8).slice(0, CODE_LENGTH);
    const code = picks.map((byte) => all[byte % all.length]).join("");
    if (isShopCode(code)) return code;
  }
}

/** The shop is found by its code. The name is for people, so an old link still works after it changes. */
export const shopPath = ({ code, slug }: { code: string; slug: string }) => `/${code}/${slug}`;
