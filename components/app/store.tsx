"use client";

import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { appText } from "@/data/content";
import { applyChanges } from "@/lib/business/changes";
import type { CommandInput, CommandName } from "@/lib/business/commands";
import { ALL, freeStock, indexStock, stockIn, type ErrorCode, type Scope, type State, type StockIndex } from "@/lib/inventory/model";
import { setTimeZone } from "@/lib/inventory/time";
import type { Business, Reply } from "@/lib/server/business";

/** `message` is ready to show. `error` says what went wrong, and `lost` means the server could not be asked. */
export type Saved = { ok: true; id: string; state: State } | { ok: false; error: ErrorCode | "lost"; message: string; variantId?: string };
type Notice = string | ((state: State) => string);
type Keep = <Name extends CommandName>(action: Name, input: CommandInput<Name>, notice: Notice) => Promise<Saved>;

type Store = {
  /** The name of the business, for bills and messages. */
  business: string;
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
  /** Sends a change to the server, which checks it and saves it. Then shows the new data with a short notice. */
  keep: Keep;
  /** The same for a button without a form: a problem is shown as the notice. */
  keepOrSay: Keep;
  /** Reads everything again, after something that was not saved with `keep`. */
  refresh: () => Promise<void>;
  /** Shows a short message without changing anything. */
  say: (text: string) => void;
};

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}

const NOTICE_MS = 4000;
/** How often to ask for news, such as an online order or a sale made on another phone. */
const NEWS_MS = 20_000;
const SEND_MS = 30_000;
const { saving } = appText;

/** While something is being saved, buttons do not react and a line moves on top. See globals.css. */
const showSaving = (on: boolean) => document.documentElement.toggleAttribute("data-saving", on);

/** Holds the logged-in person's business. `first` comes from the server with the page, and every change goes back to it. */
export function StoreProvider({ first, children }: { first: Business; children: ReactNode }) {
  const [state, setState] = useState(first.state);
  // Before anything below is drawn, so every time on the screen is in the business's zone. Only in the browser: on the
  // server one zone would be shared by every business.
  if (typeof window !== "undefined") setTimeZone(state.timeZone);
  const [chosen, setScope] = useState<Scope>(ALL);
  // A deleted shop cannot stay chosen, also when it was deleted on another phone.
  const scope = state.shops.some((shop) => shop.id === chosen) ? chosen : ALL;
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const index = useMemo(() => indexStock(state.entries), [state.entries]);
  const free = useMemo(() => freeStock(state, index), [state, index]);

  /** The newest data and its version, also between two renders. */
  const latest = useRef<Pick<Business, "version" | "state">>(first);
  /** Changes go one after the other. The same one pressed twice is sent once. */
  const line = useRef<{ text: string; answer: Promise<Saved> }[]>([]);
  /** A change that got no answer. If it is pressed again, the server can tell that it is the same one. */
  const unanswered = useRef<{ text: string; key: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  const say = useCallback((text: string) => setNotice({ text }), []);

  const show = useCallback((version: number, next: State) => {
    latest.current = { version, state: next };
    setState(next);
  }, []);

  /** Reads everything again when someone else changed something. */
  const askForNews = useCallback(async () => {
    try {
      const response = await fetch(`/api/business?version=${latest.current.version}`, { cache: "no-store" });
      if (response.status !== 200 || response.redirected) return;
      const business = (await response.json()) as Business;
      if (business.version > latest.current.version) show(business.version, business.state);
    } catch {
      // No internet. It asks again soon.
    }
  }, [show]);

  useEffect(() => {
    const wake = () => {
      if (document.visibilityState === "visible") void askForNews();
    };
    const timer = setInterval(askForNews, NEWS_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [askForNews]);

  const send = useCallback(
    async (action: CommandName, input: unknown, text: string): Promise<Saved> => {
      const key = unanswered.current?.text === text ? unanswered.current.key : crypto.randomUUID();
      unanswered.current = { text, key };
      let response: Response;
      let reply: Reply;
      try {
        response = await fetch(`/api/business/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, input }), signal: AbortSignal.timeout(SEND_MS) });
        if (response.status === 401) return { ok: false, error: "lost", message: saving.loggedOut };
        if (response.status !== 200 && response.status !== 409) return { ok: false, error: "lost", message: saving.failed };
        reply = (await response.json()) as Reply;
      } catch {
        return { ok: false, error: "lost", message: saving.offline };
      }
      unanswered.current = null;
      if (!reply.ok) {
        // The screen was probably old, so the newest data is fetched too.
        void askForNews();
        return { ok: false, error: reply.error, message: appText.errors[reply.error], variantId: reply.variantId };
      }
      if (reply.changes && reply.version === latest.current.version + 1) show(reply.version, applyChanges(latest.current.state, reply.changes));
      else await askForNews();
      return { ok: true, id: reply.id, state: latest.current.state };
    },
    [askForNews, show],
  );

  const keep = useCallback<Keep>(
    (action, input, words) => {
      const text = `${action} ${JSON.stringify(input)}`;
      const same = line.current.find((item) => item.text === text);
      if (same) return same.answer;
      const before = line.current.at(-1)?.answer;
      const answer = (async () => {
        await before;
        const saved = await send(action, input, text);
        line.current = line.current.filter((item) => item.text !== text);
        if (line.current.length === 0) showSaving(false);
        if (saved.ok) say(typeof words === "string" ? words : words(saved.state));
        return saved;
      })();
      line.current.push({ text, answer });
      showSaving(true);
      return answer;
    },
    [send, say],
  );
  const keepOrSay = useCallback<Keep>(
    async (action, input, words) => {
      const saved = await keep(action, input, words);
      if (!saved.ok) say(saved.message);
      return saved;
    },
    [keep, say],
  );

  const store = useMemo<Store>(
    () => ({
      business: first.name,
      state,
      index,
      free,
      scope,
      setScope,
      shopId: state.shops.some((shop) => shop.id === scope) ? scope : state.shops[0].id,
      stock: (variantId, where = scope) => stockIn(index, state.shops, variantId, where),
      keep,
      keepOrSay,
      refresh: askForNews,
      say,
    }),
    [first.name, state, index, free, scope, keep, keepOrSay, askForNews, say],
  );

  return (
    <StoreContext value={store}>
      {/* Lists that remember sums by day are made again in the new zone. */}
      <Fragment key={state.timeZone}>{children}</Fragment>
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
