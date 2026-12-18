import { useState } from "react";
import { appText } from "@/data/content";
import { savePhoto } from "@/lib/photo";
import type { PhotoKind } from "@/lib/photo-kinds";

/** Saves chosen photos. `busy` is true until all are saved, so a form can wait with its own saving. */
export function usePhotoUpload(kind: PhotoKind) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** The addresses of the photos that were saved. */
  async function upload(files: File[]): Promise<string[]> {
    if (!files.length || busy) return [];
    setBusy(true);
    setError(undefined);
    const results = await Promise.all(files.map((file) => savePhoto(file, kind)));
    setBusy(false);
    const failed = results.find((result) => !result.ok);
    if (failed && !failed.ok) setError(appText.errors[failed.error]);
    return results.flatMap((result) => (result.ok ? [result.url] : []));
  }
  return { busy, error, upload };
}
