import type { State } from "@/lib/inventory/model";

/** The lists of a business. The first group shows the newest first, so a new row goes on top. The second grows at the end. */
const NEW_ON_TOP = ["products", "entries", "sales", "orders", "bills", "payments", "webOrders", "transfers", "customerPayments"] as const;
const NEW_AT_END = ["shops", "members", "vendors", "customers"] as const;
export const LISTS = [...NEW_ON_TOP, ...NEW_AT_END];
export type ListName = (typeof LISTS)[number];

/** Only what is different, so saving a bill on a phone sends that bill back and not the whole business. */
export type Changes = {
  put: { [Name in ListName]?: State[Name][number][] };
  gone: { [Name in ListName]?: string[] };
  pay?: State["pay"];
  timeZone?: string;
  nextId: number;
};

type Row = { id: string };
const isSame = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function changesBetween(before: State, after: State): Changes {
  const changes: Changes = { put: {}, gone: {}, nextId: after.nextId };
  for (const list of LISTS) {
    if (before[list] === after[list]) continue;
    const now: Row[] = after[list];
    const old = new Map<string, Row>(before[list].map((row) => [row.id, row]));
    const left = new Set(now.map((row) => row.id));
    const put = now.filter((row) => !isSame(old.get(row.id), row));
    const gone = [...old.keys()].filter((id) => !left.has(id));
    if (put.length) Object.assign(changes.put, { [list]: put });
    if (gone.length) changes.gone[list] = gone;
  }
  if (!isSame(before.pay, after.pay)) changes.pay = after.pay;
  if (before.timeZone !== after.timeZone) changes.timeZone = after.timeZone;
  return changes;
}

export function applyChanges(state: State, { put, gone, pay, timeZone, nextId }: Changes): State {
  const next: State = { ...state, nextId, pay: pay ?? state.pay, timeZone: timeZone ?? state.timeZone };
  for (const list of LISTS) {
    const rows: Row[] = put[list] ?? [];
    if (!rows.length && !gone[list]) continue;
    const had: Row[] = state[list];
    const changed = new Map(rows.map((row) => [row.id, row]));
    const away = new Set(gone[list]);
    const known = new Set(had.map((row) => row.id));
    const kept = had.filter((row) => !away.has(row.id)).map((row) => changed.get(row.id) ?? row);
    const added = rows.filter((row) => !known.has(row.id));
    Object.assign(next, { [list]: (NEW_ON_TOP as readonly string[]).includes(list) ? [...added, ...kept] : [...kept, ...added] });
  }
  return next;
}
