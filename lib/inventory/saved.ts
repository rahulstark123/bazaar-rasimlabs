import { findVariant, newAbout, type State } from "@/lib/inventory/model";
import { newLook } from "@/lib/online/look";
import { createSampleState } from "@/lib/inventory/sample";

/**
 * Keeps the sample business in this browser, so the owner app and a shop's page show the same goods in every tab.
 * TODO: remove when a backend is added. Raise VERSION whenever the shape of State changes.
 */
const VERSION = 5;
export const SAVED_KEY = "bazaar-sample";

/** Version 4 did not keep the cost price with a sale. Today's cost is the closest there is. */
const fromVersion4 = (state: State): State => ({
  ...state,
  sales: state.sales.map((sale) => {
    const order = state.webOrders.find((item) => item.shopId === sale.shopId && item.steps.some((step) => step.status === "completed" && step.at === sale.at));
    return { ...sale, orderId: order?.id ?? null, fee: order?.fee ?? 0, lines: sale.lines.map((line) => ({ ...line, cost: findVariant(state.products, line.variantId)?.variant.cost ?? null })) };
  }),
});

/** Version 3 had no transfers between shops. */
const fromVersion3 = (state: State): State => fromVersion4({ ...state, transfers: [] });

/** Version 2 had no customer orders. */
const fromVersion2 = (state: State): State => fromVersion3({ ...state, webOrders: [] });

/** Version 1 had one photo for each product, no description and no shop design. What the owner added is kept. */
const fromVersion1 = (state: State): State => ({
  ...fromVersion2(state),
  products: state.products.map(({ photo, ...product }: State["products"][number] & { photo?: string }) => ({ ...product, photos: photo ? [photo] : [], about: newAbout() })),
  shops: state.shops.map((shop) => ({ ...shop, online: { ...shop.online, look: newLook() } })),
});

export function loadState(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null") as { version: number; state: State } | null;
    if (saved?.version === VERSION) return saved.state;
    if (saved?.version === 4) return fromVersion4(saved.state);
    if (saved?.version === 3) return fromVersion3(saved.state);
    if (saved?.version === 2) return fromVersion2(saved.state);
    if (saved?.version === 1) return fromVersion1(saved.state);
  } catch {
    // Unreadable or blocked storage: start from the sample.
  }
  const state = createSampleState();
  saveState(state);
  return state;
}

/** False when the browser has no room or does not allow saving. */
export function saveState(state: State): boolean {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ version: VERSION, state }));
    return true;
  } catch {
    return false;
  }
}
