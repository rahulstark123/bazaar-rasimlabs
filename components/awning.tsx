import { cn } from "@/lib/utils";

const STRIPES = 16;
const HEIGHT = { full: "h-16 sm:h-24", short: "h-9", edge: "h-8", trim: "h-3.5" };

/** The shop awning. Eight stripes on a phone, sixteen when there is room. */
export function Awning({ className, size = "full" }: { className?: string; size?: keyof typeof HEIGHT }) {
  return (
    <div className={cn("relative z-10 drop-shadow-[0_14px_14px_rgb(0_0_0/0.35)]", className)}>
      {(size === "full" || size === "short") && <div className="h-2.5 rounded-t-md bg-cobalt-950 sm:h-3" />}
      <div className={cn("flex", HEIGHT[size])}>
        {Array.from({ length: STRIPES }, (_, index) => (
          <span
            key={index}
            className={cn("awning-stripe flex-1 rounded-b-full", index % 2 ? "bg-sand-50" : "bg-cobalt-700", index >= STRIPES / 2 && "hidden sm:block")}
          />
        ))}
      </div>
    </div>
  );
}
