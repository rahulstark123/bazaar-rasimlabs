/**
 * Every photo is made small twice: in the browser, so little mobile data is used, and on the server, which makes the kept WebP file.
 * `side` is the longest side in pixels. `open` photos are for customers too. Others are sent only to people of the same workspace.
 */
export const PHOTO_KINDS = {
  product: { side: 1000, quality: 76, open: true },
  logo: { side: 400, quality: 82, open: true },
  cover: { side: 1400, quality: 74, open: true },
  // A QR code must stay sharp to be scanned.
  qr: { side: 900, quality: 90, open: true },
  bill: { side: 1600, quality: 70, open: false },
} as const;

export type PhotoKind = keyof typeof PHOTO_KINDS;
export type PhotoError = "photo" | "photoNotSaved";

export const isPhotoKind = (value: string): value is PhotoKind => Object.hasOwn(PHOTO_KINDS, value);

/** What the browser may send. Below the 4.5 MB that Vercel accepts. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
