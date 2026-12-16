import { MARK_RECTS } from "@/lib/brand-mark";
import { PARENT, SITE } from "@/lib/site";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-foreground">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-8 shrink-0" fill="currentColor">
        {MARK_RECTS.map(([x, y, width, height], index) => (
          <rect key={index} x={x} y={y} width={width} height={height} />
        ))}
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-lg font-bold leading-none">{SITE.name}</span>
        <span className="mt-1 text-xs font-medium text-brand">by {PARENT.name}</span>
      </span>
    </span>
  );
}
