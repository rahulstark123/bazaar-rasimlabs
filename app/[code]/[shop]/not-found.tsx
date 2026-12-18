import { shopText as text } from "@/data/content";

/** Inside the shop's page, for a wrong order link. */
export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-balance font-display text-4xl">{text.noOrder}</h1>
      <p className="mt-3 text-muted-foreground">{text.noOrderText}</p>
    </div>
  );
}
