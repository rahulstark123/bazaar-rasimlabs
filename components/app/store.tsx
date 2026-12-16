"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { appText } from "@/data/content";
import { ALL, freeStock, indexStock, stockIn, type Actor, type Outcome, type Scope, type State, type StockIndex } from "@/lib/inventory/model";
import { SAMPLE_OWNER, createSampleState } from "@/lib/inventory/sample";
import { SAVED_KEY, loadState, saveState } from "@/lib/inventory/saved";

type Store = {
  state: State;
  index: StockIndex;
  /** What can still be sold: the stock less the goods kept aside for online orders. */
  free: StockIndex;
  /** The shop being looked at, or all of them. */
  scope: Scope;
  setScope: (scope: Scope) => void;
  /** Where new stock and sales go when all shops are shown. */
  shopId: string;
  stock: (variantId: string, scope?: Scope) => number;
  actor: () => Actor;
  /** Keeps a successful change and says so. Returns the words for the problem, or null when it worked. */
  keep: (outcome: Outcome, notice: string) => string | null;
  /** Shows a short message without changing anything. */
  say: (text: string) => void;
  restart: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}

const NOTICE_MS = 4000;

/**
 * Holds the sample business. Render it in the browser only, because it is kept in the browser's storage.
 * TODO: with a backend, reads come from the server and `keep` becomes a server call.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(loadState);
  const [scope, setScope] = useState<Scope>(ALL);
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const index = useMemo(() => indexStock(state.entries), [state.entries]);
  const free = useMemo(() => freeStock(state, index), [state, index]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Another tab changed the business: show the same here.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === SAVED_KEY && event.newValue) setState(loadState());
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  const actor = useCallback(() => ({ by: SAMPLE_OWNER, at: new Date().toISOString() }), []);
  const keep = useCallback((outcome: Outcome, text: string) => {
    if (!outcome.ok) return appText.errors[outcome.error];
    setState(outcome.state);
    setNotice({ text: saveState(outcome.state) ? text : appText.notSaved });
    return null;
  }, []);
  const say = useCallback((text: string) => setNotice({ text }), []);
  const restart = useCallback(() => {
    const fresh = createSampleState();
    saveState(fresh);
    setState(fresh);
    setScope(ALL);
    setNotice({ text: appText.restartDone });
  }, []);

  const store = useMemo<Store>(
    () => ({
      state,
      index,
      free,
      scope,
      setScope,
      shopId: state.shops.some((shop) => shop.id === scope) ? scope : state.shops[0].id,
      stock: (variantId, where = scope) => stockIn(index, state.shops, variantId, where),
      actor,
      keep,
      say,
      restart,
    }),
    [state, index, free, scope, actor, keep, say, restart],
  );

  return (
    <StoreContext value={store}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center lg:bottom-8 print:hidden">
        {notice && (
          <p className="entry-in flex items-center gap-2.5 rounded-full bg-cobalt-950 px-5 py-3 text-sm font-medium text-white shadow-xl ring-1 ring-white/20">
            <Check className="size-4 shrink-0 text-sand-300" aria-hidden="true" />
            {notice.text}
          </p>
        )}
      </div>
    </StoreContext>
  );
}
