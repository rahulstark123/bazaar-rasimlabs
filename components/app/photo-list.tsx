"use client";

import Image from "next/image";
import { useEffect, type Dispatch, type SetStateAction } from "react";
import { Camera, LoaderCircle, Star, X } from "lucide-react";
import { usePhotoUpload } from "@/components/app/use-photo-upload";
import { FieldError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { MAX_PHOTOS } from "@/lib/inventory/model";
import { cn } from "@/lib/utils";

const { form: text } = appText;
/** The round mark is small so the photo stays visible, but the place to tap is full size. */
const tool = "group inline-flex size-11 cursor-pointer items-center justify-center rounded-full";
const mark = "flex size-8 items-center justify-center rounded-full bg-cobalt-950/85 text-white group-hover:bg-cobalt-950";

type PhotoListProps = {
  photos: string[];
  onChange: Dispatch<SetStateAction<string[]>>;
  /** Tells the form to wait while photos are being saved. */
  onBusy: (busy: boolean) => void;
};

/** Several photos of one product. The first is shown in lists, and any other can be made the first. */
export function PhotoList({ photos, onChange, onBusy }: PhotoListProps) {
  const { busy, error, upload } = usePhotoUpload("product");
  useEffect(() => onBusy(busy), [busy, onBusy]);

  async function add(files: File[]) {
    const saved = await upload(files.slice(0, MAX_PHOTOS - photos.length));
    // Others may have been removed while these were on their way.
    if (saved.length) onChange((now) => [...now, ...saved]);
  }

  return (
    <fieldset className="min-w-0">
      <legend className="font-medium">{text.photos}</legend>
      <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo} className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-card">
            <Image src={photo} alt={`${text.photos} ${index + 1}`} fill unoptimized className="object-cover" />
            <button type="button" aria-label={`${text.removePhoto} ${index + 1}`} onClick={() => onChange(photos.filter((item) => item !== photo))} className={cn(tool, "absolute right-0 top-0")}>
              <span className={mark}>
                <X className="size-4" aria-hidden="true" />
              </span>
            </button>
            {index === 0 ? (
              <span className="absolute bottom-2 left-2 rounded-full bg-cobalt-950/85 px-3 py-1 text-sm font-medium text-white">{text.mainPhoto}</span>
            ) : (
              <button type="button" aria-label={`${text.makeMain} (${index + 1})`} title={text.makeMain} onClick={() => onChange([photo, ...photos.filter((item) => item !== photo)])} className={cn(tool, "absolute bottom-0 left-0")}>
                <span className={mark}>
                  <Star className="size-4" aria-hidden="true" />
                </span>
              </button>
            )}
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-foreground/45 bg-card p-2 text-center text-sm font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busy}
                className="sr-only"
                onChange={(event) => {
                  void add([...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
              />
              {busy ? <LoaderCircle className="size-6 animate-spin text-brand motion-reduce:animate-none" aria-hidden="true" /> : <Camera className="size-6 text-brand" aria-hidden="true" />}
              <span aria-live="polite">{busy ? text.savingPhoto : photos.length ? text.morePhotos : text.photo}</span>
            </label>
          </li>
        )}
      </ul>
      <FieldError id="photo-error" message={error} />
      <p className="mt-2 text-sm text-muted-foreground">{text.photosHint}</p>
    </fieldset>
  );
}
