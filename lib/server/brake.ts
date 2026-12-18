import "server-only";

const WINDOW_MS = 10 * 60_000;
const seen = new Map<string, number[]>();

/** Slows down guessing. Kept in this server's memory, on top of Supabase's own limits. */
export function tooManyTries(key: string, most: number, now = Date.now()): boolean {
  if (seen.size > 10_000) seen.clear();
  const tries = (seen.get(key) ?? []).filter((at) => at > now - WINDOW_MS);
  if (tries.length >= most) return true;
  seen.set(key, [...tries, now]);
  return false;
}
