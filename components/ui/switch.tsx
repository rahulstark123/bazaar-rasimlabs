import { cn } from "@/lib/utils";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className="inline-flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full">
      <span aria-hidden="true" className={cn("flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors motion-reduce:transition-none", checked ? "border-brand bg-brand" : "border-foreground/50 bg-card")}>
        <span className={cn("size-5 rounded-full transition-transform motion-reduce:transition-none", checked ? "translate-x-5 bg-brand-foreground" : "bg-foreground/60")} />
      </span>
    </button>
  );
}
