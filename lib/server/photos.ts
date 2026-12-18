import "server-only";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { PHOTO_KINDS, type PhotoKind } from "@/lib/photo-kinds";

const env = process.env;
const prefix = (env.S3_STORAGE_PREFIX || "bazaar").replace(/^\/+|\/+$/g, "");
const NAME = /^[0-9a-f-]{36}\.webp$/;
const MAX_PIXELS = 40_000_000;

let client: S3Client | undefined;
const storage = () =>
  (client ??= new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || "auto",
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? "" },
    forcePathStyle: true,
  }));

/** One folder for each workspace: bazaar/12/product/…webp */
const keyFor = (wid: number, kind: PhotoKind, name: string) => `${prefix}/${wid}/${kind}/${name}`;

const addressOf = (wid: number, kind: PhotoKind, name: string) => (PHOTO_KINDS[kind].open ? `${(env.S3_PUBLIC_BASE_URL ?? "").replace(/\/+$/, "")}/${keyFor(wid, kind, name)}` : `/api/photos/${kind}/${name}`);

/** Makes a small WebP. Anything hidden in the photo, such as the place it was taken, is left out. Null when it is not a photo. */
export async function compress(file: Uint8Array, kind: PhotoKind): Promise<Buffer | null> {
  const { side, quality } = PHOTO_KINDS[kind];
  try {
    const image = sharp(file, { limitInputPixels: MAX_PIXELS });
    const { format } = await image.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") return null;
    return await image.rotate().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).webp({ quality, effort: 5 }).toBuffer();
  } catch {
    return null;
  }
}

/** Keeps the photo and gives its address. The name cannot be guessed, and a new photo always has a new name. */
export async function storePhoto(wid: number, kind: PhotoKind, photo: Buffer): Promise<string> {
  const name = `${crypto.randomUUID()}.webp`;
  const { open } = PHOTO_KINDS[kind];
  await storage().send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET_NAME,
      Key: keyFor(wid, kind, name),
      Body: photo,
      ContentType: "image/webp",
      CacheControl: open ? "public, max-age=31536000, immutable" : "private, no-store",
    }),
  );
  return addressOf(wid, kind, name);
}

/** True for a photo this workspace uploaded, so nobody can save a link to somewhere else. */
export function isPhotoOf(wid: number, kind: PhotoKind, url: string): boolean {
  const name = url.slice(url.lastIndexOf("/") + 1);
  return NAME.test(name) && url === addressOf(wid, kind, name);
}

/** A private photo of this workspace. Null when there is none. */
export async function readPrivatePhoto(wid: number, kind: PhotoKind, name: string) {
  if (!NAME.test(name)) return null;
  try {
    const { Body } = await storage().send(new GetObjectCommand({ Bucket: env.S3_BUCKET_NAME, Key: keyFor(wid, kind, name) }));
    return Body ? Body.transformToWebStream() : null;
  } catch (error) {
    if (error instanceof Error && error.name === "NoSuchKey") return null;
    throw error;
  }
}
