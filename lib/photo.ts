const MAX_BYTES = 10 * 1024 * 1024;

/** Makes a chosen photo small enough to keep, as a data address. Null when it is not a photo or is too large. */
export async function readPhoto(file: File, longestSide = 800): Promise<string | null> {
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
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return null;
  }
}
