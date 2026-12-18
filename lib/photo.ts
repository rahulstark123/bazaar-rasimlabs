import { PHOTO_KINDS, type PhotoError, type PhotoKind } from "@/lib/photo-kinds";

const MAX_BYTES = 10 * 1024 * 1024;

/** Makes a chosen photo small before it uses the owner's mobile data. Null when it is not a photo or is too large. */
async function shrink(file: File, longestSide: number): Promise<Blob | null> {
  if (!file.type.startsWith("image/") || file.size > MAX_BYTES) return null;
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, longestSide / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    // Good quality here, because the server compresses it once more.
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  } catch {
    return null;
  }
}

/** Makes the photo small, sends it to our server and gives the address to keep. */
export async function savePhoto(file: File, kind: PhotoKind): Promise<{ ok: true; url: string } | { ok: false; error: PhotoError }> {
  const small = await shrink(file, PHOTO_KINDS[kind].side);
  if (!small) return { ok: false, error: "photo" };
  try {
    const response = await fetch(`/api/photos?kind=${kind}`, { method: "POST", body: small, headers: { "Content-Type": small.type } });
    if (!response.ok) return { ok: false, error: "photoNotSaved" };
    const { url } = (await response.json()) as { url: string };
    return { ok: true, url };
  } catch {
    return { ok: false, error: "photoNotSaved" };
  }
}
