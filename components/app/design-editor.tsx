"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, ImagePlus, X } from "lucide-react";
import { LineIdeas } from "@/components/app/ai/ai-parts";
import { DesignThumbnail } from "@/components/app/design-thumbnail";
import { ProductPicture, sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FieldError, FormError, SelectField, TextAreaField } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { appText, content, shopText } from "@/data/content";
import type { Shop } from "@/lib/inventory/model";
import { COLOURS, DESIGNS, MAX_PICKS, MESSAGE_MAX, NOTICE_MAX, PREVIEW_LOOK, PREVIEW_READY, orderCategories, type Look } from "@/lib/online/look";
import { catalogue } from "@/lib/online/shop";
import { shopPath } from "@/lib/slug";
import { usePhotoUpload } from "@/components/app/use-photo-upload";
import { cn } from "@/lib/utils";

const { design: text } = appText.online;

/** The shop's real page in a frame. It is sent every change before it is saved. */
function Preview({ shop, look, className }: { shop: Shop; look: Look; className?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage({ type: PREVIEW_LOOK, look }, window.location.origin);
    const listen = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.data?.type === PREVIEW_READY) send();
    };
    send();
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [look]);
  return <iframe ref={frame} src={shopPath(shop.online)} title={`${text.preview}: ${shop.name}`} loading="lazy" className={cn("block border-0 bg-background", className)} />;
}

function PhotoField({ label, hint, photo, kind, wide = false, onChange }: { label: string; hint: string; photo: string | null; kind: "logo" | "cover"; wide?: boolean; onChange: (photo: string | null) => void }) {
  const { busy, error, upload } = usePhotoUpload(kind);
  async function choose(file?: File) {
    const [saved] = await upload(file ? [file] : []);
    if (saved) onChange(saved);
  }
  return (
    <div className="flex items-center gap-4">
      <span className={cn("relative flex h-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-foreground/45 bg-card", wide ? "w-32" : "w-20")}>
        {photo ? <Image src={photo} alt="" fill unoptimized className={wide ? "object-cover" : "object-contain"} /> : <ImagePlus className="size-6 text-brand" aria-hidden="true" />}
      </span>
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="text-pretty text-sm text-muted-foreground">{hint}</p>
        <div className="flex gap-5">
          <label className="relative inline-flex min-h-11 cursor-pointer items-center rounded font-medium text-brand underline underline-offset-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              className="sr-only"
              onChange={(event) => {
                void choose(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {busy ? appText.form.savingPhoto : photo ? text.change : text.add}
            <span className="sr-only"> {label}</span>
          </label>
          {photo && (
            <button type="button" onClick={() => onChange(null)} className="min-h-11 cursor-pointer font-medium underline underline-offset-4">
              {text.remove}
              <span className="sr-only"> {label}</span>
            </button>
          )}
        </div>
        <FieldError id={`${label}-error`} message={error} />
      </div>
    </div>
  );
}

const Section = ({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) => (
  <section className="border-t border-border pt-8">
    <h2 className={sectionTitle}>{title}</h2>
    {lead && <p className="mt-1 text-pretty text-muted-foreground">{lead}</p>}
    <div className="mt-5 grid gap-6">{children}</div>
  </section>
);

const iconButton = "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07] disabled:cursor-default disabled:opacity-30";

function Controls({ shop, look, change }: { shop: Shop; look: Look; change: (part: Partial<Look>) => void }) {
  const { state, free } = useStore();
  const goods = catalogue(state, free, shop);
  const picks = look.picks.flatMap((id) => goods.find((product) => product.id === id) ?? []);
  const categories = orderCategories([...new Set(goods.map((product) => product.category || shopText.other))], look.categories);
  const own = !Object.values(COLOURS).includes(look.colour);

  function move(from: number, to: number) {
    const next = [...categories];
    next.splice(to, 0, ...next.splice(from, 1));
    change({ categories: next });
  }

  return (
    <div className="grid min-w-0 gap-10">
      <Section title={text.page} lead={text.pageText}>
        <div role="radiogroup" aria-label={text.page} className="grid grid-cols-2 gap-3 sm:gap-4">
          {DESIGNS.map((design) => {
            const words = content.designs.items.find((item) => item.id === design)!;
            return (
              <label
                key={design}
                className="relative flex cursor-pointer flex-col items-center rounded-2xl border border-border bg-card p-3 text-center has-checked:border-brand has-checked:ring-2 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
              >
                <input type="radio" name="design" className="sr-only" checked={look.design === design} onChange={() => change({ design })} />
                <DesignThumbnail design={design} look={look} />
                <span className="mt-3 font-semibold">{words.name}</span>
                <span className="text-pretty text-sm text-muted-foreground">{words.suits}</span>
              </label>
            );
          })}
        </div>
      </Section>

      <Section title={text.colour} lead={text.colourText}>
        <div role="radiogroup" aria-label={text.colour} className="grid grid-cols-4 gap-x-2 gap-y-4">
          {(Object.keys(COLOURS) as (keyof typeof COLOURS)[]).map((name) => (
            <label key={name} className="group relative flex cursor-pointer flex-col items-center gap-1.5 text-sm">
              <input type="radio" name="colour" className="peer sr-only" checked={look.colour === COLOURS[name]} onChange={() => change({ colour: COLOURS[name] })} />
              <span
                style={{ backgroundColor: COLOURS[name] }}
                className="size-12 rounded-full border-4 border-background outline-2 outline-transparent peer-checked:outline-foreground peer-focus-visible:outline-3 peer-focus-visible:outline-ring"
              />
              <span className="group-has-checked:font-semibold">{text.colours[name]}</span>
            </label>
          ))}
        </div>
        <label className="flex min-h-14 cursor-pointer items-center gap-4 font-medium">
          <input type="color" value={look.colour} onChange={(event) => change({ colour: event.target.value })} className={cn("h-12 w-16 cursor-pointer rounded-xl border bg-card p-1", own ? "border-brand ring-2 ring-brand" : "border-foreground/45")} />
          {text.own}
        </label>
      </Section>

      <Section title={text.board}>
        <PhotoField label={text.logo} hint={text.logoText} photo={look.logo} kind="logo" onChange={(logo) => change({ logo })} />
        <PhotoField label={text.cover} hint={text.coverText} photo={look.cover} kind="cover" wide onChange={(cover) => change({ cover })} />
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium">{text.awning}</span>
          <Switch checked={look.awning} label={text.awning} onChange={() => change({ awning: !look.awning })} />
        </div>
        <fieldset>
          <legend className="font-medium">{text.letters}</legend>
          <div className="mt-2 flex gap-2">
            {(["classic", "modern"] as const).map((letters) => (
              <ChoicePill key={letters} type="radio" name="letters" checked={look.letters === letters} onChange={() => change({ letters })} className={cn("text-lg", letters === "classic" && "font-display")}>
                {text.lettersOf[letters]}
              </ChoicePill>
            ))}
          </div>
        </fieldset>
        <Field id="notice" autoComplete="off" maxLength={NOTICE_MAX} label={text.notice} hint={text.noticeHint} optional value={look.notice} onChange={(event) => change({ notice: event.target.value })} />
        <LineIdeas kind="notice" shop={shop} idea={() => look.notice} max={NOTICE_MAX} onPick={(notice) => change({ notice })} />
      </Section>

      {goods.length > 0 && (
        <Section title={text.first}>
          <div>
            <h3 className="font-medium">{text.picks}</h3>
            <p className="text-sm text-muted-foreground">{text.picksText}</p>
            {picks.length > 0 && (
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {picks.map((product) => (
                  <li key={product.id} className="flex items-center gap-3 py-2">
                    <ProductPicture product={product} className="size-11 text-xl" />
                    <span className="min-w-0 flex-1 font-medium">{product.name}</span>
                    <button type="button" aria-label={`${text.remove} ${product.name}`} onClick={() => change({ picks: look.picks.filter((id) => id !== product.id) })} className={iconButton}>
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              {picks.length >= MAX_PICKS ? (
                <p className="text-sm">{text.picksFull}</p>
              ) : (
                <SelectField id="pick" label={text.addPick} optional value="" onChange={(event) => change({ picks: [...picks.map((product) => product.id), event.target.value] })}>
                  <option value="" disabled>
                    {text.choosePick}
                  </option>
                  {goods
                    .filter((product) => !look.picks.includes(product.id))
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                </SelectField>
              )}
            </div>
          </div>
          {categories.length > 1 && (
            <div>
              <h3 className="font-medium">{text.categories}</h3>
              <ol className="mt-2 divide-y divide-border border-y border-border">
                {categories.map((name, place) => (
                  <li key={name} className="flex items-center gap-1 py-1">
                    <span className="flex-1">{name}</span>
                    <button type="button" aria-label={`${text.up}: ${name}`} disabled={place === 0} onClick={() => move(place, place - 1)} className={iconButton}>
                      <ArrowUp className="size-5" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`${text.down}: ${name}`} disabled={place === categories.length - 1} onClick={() => move(place, place + 1)} className={iconButton}>
                      <ArrowDown className="size-5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Section>
      )}

      <Section title={text.share}>
        <TextAreaField id="share-message" rows={3} maxLength={MESSAGE_MAX} label={text.message} hint={text.messageHint} optional value={look.message} onChange={(event) => change({ message: event.target.value })} />
      </Section>
    </div>
  );
}

/** Changes one shop's design next to its real page. Customers see nothing until it is saved. */
export function DesignEditor({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const { keep } = useStore();
  const [look, setLook] = useState(shop.online.look);
  const [problem, setProblem] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const changed = JSON.stringify(look) !== JSON.stringify(shop.online.look);

  async function save() {
    const saved = await keep("saveOnline", { shopId: shop.id, change: { look: { ...look, notice: look.notice.trim(), message: look.message.trim() } } }, text.saved);
    if (saved.ok) onClose();
    else setProblem(saved.message);
  }

  return (
    <Dialog size="large" changed={changed} title={text.title} lead={`${shop.name}. ${text.lead}`} onClose={onClose}>
      <div className="mt-6 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
        <div className="min-w-0">
          <Controls shop={shop} look={look} change={(part) => setLook((current) => ({ ...current, ...part }))} />
          <div className="mt-10">
            <FormError message={problem} />
          </div>
          <div className="sticky bottom-3 z-20 mt-4 flex items-center gap-2 rounded-3xl border border-border bg-card p-3 shadow-lg lg:pl-6">
            <p role="status" className={cn("flex-1 text-sm max-lg:sr-only", changed ? "font-medium text-notice" : "text-muted-foreground")}>
              {changed ? text.changed : text.same}
            </p>
            <Button variant="outline" onClick={() => setPreviewing(true)} className="h-12 flex-1 px-4 lg:hidden">
              <Eye aria-hidden="true" />
              {text.preview}
            </Button>
            {changed && (
              <Button variant="ghost" onClick={() => setLook(shop.online.look)} className="h-12 px-4">
                {text.undo}
              </Button>
            )}
            <Button onClick={save} disabled={!changed} className="h-12 flex-1 px-5 lg:flex-none lg:px-8">
              {text.save}
            </Button>
          </div>
        </div>
        <aside aria-label={text.preview} className="sticky top-24 hidden px-2 lg:block">
          <Preview shop={shop} look={look} className="h-[calc(94dvh-11rem)] max-h-190 w-full rounded-[2rem] ring-8 ring-cobalt-950" />
          <p className="mt-4 text-center text-sm text-muted-foreground">{text.previewText}</p>
        </aside>
      </div>
      {previewing && (
        <Dialog title={text.preview} lead={text.previewText} onClose={() => setPreviewing(false)}>
          <Preview shop={shop} look={look} className="-mx-5 mt-4 h-[68dvh] w-[calc(100%+2.5rem)] border-y border-border sm:mx-0 sm:w-full" />
        </Dialog>
      )}
    </Dialog>
  );
}
