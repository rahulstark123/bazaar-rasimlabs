import { DESIGN_PREVIEWS } from "@/components/design-previews";
import { lookStyle, type Design, type Look } from "@/lib/online/look";

/** A small picture of a design in the shop's own colour and letters. */
export function DesignThumbnail({ design, look }: { design: Design; look: Look }) {
  const Preview = DESIGN_PREVIEWS[design];
  return (
    <div aria-hidden="true" className="paper h-50 w-30 shrink-0 overflow-hidden rounded-xl border border-border bg-background">
      <div style={lookStyle(look)} className="pointer-events-none h-125 w-75 origin-top-left scale-40">
        <Preview />
      </div>
    </div>
  );
}
