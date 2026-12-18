/**
 * Times are kept in UTC and shown in the business's own time zone, which is India's unless the owner chose another.
 * The owner app sets it once with setTimeZone; the server keeps India's.
 */
export const DEFAULT_ZONE = "Asia/Kolkata";

const make = (zone: string) => ({
  zone,
  day: new Intl.DateTimeFormat("en-CA", { timeZone: zone }),
  time: new Intl.DateTimeFormat("en-IN", { timeZone: zone, hour: "numeric", minute: "2-digit" }),
  date: new Intl.DateTimeFormat("en-IN", { timeZone: zone, day: "numeric", month: "short" }),
  hour: new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }),
  clock: new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  longDate: new Intl.DateTimeFormat("en-IN", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }),
});
let use = make(DEFAULT_ZONE);

/** True for a name such as Asia/Dubai that this device knows. */
export function isTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone.length > 0;
  } catch {
    return false;
  }
}

/** Changes the zone of every time and day shown from now on. */
export function setTimeZone(zone: string) {
  if (zone !== use.zone && isTimeZone(zone)) use = make(zone);
}
export const timeZoneNow = () => use.zone;

/** The date in the business's zone, as 2026-12-16. */
export const dayKey = (at: string | number | Date) => use.day.format(new Date(at));
export const daysAgoKey = (days: number, now = Date.now()) => dayKey(now - days * 86_400_000);
export const formatTime = (at: string) => use.time.format(new Date(at));
/** "16:31", which spreadsheets read as a time. */
export const clockTime = (at: string) => use.clock.format(new Date(at));
/** The hour there, 0 to 23. */
export const hourOf = (at: string) => Number(use.hour.format(new Date(at)));
export const formatDate = (at: string) => use.date.format(new Date(at));

/** Whole days from today to a date such as an expiry. Negative when it has passed. */
export const daysUntil = (dateKey: string, now = Date.now()) => Math.round((Date.parse(dateKey) - Date.parse(dayKey(now))) / 86_400_000);

export const addDays = (dateKey: string, days: number) => new Date(Date.parse(dateKey) + days * 86_400_000).toISOString().slice(0, 10);

/** "Thursday, 17 December 2026". */
export function formatLongDate(at: string) {
  const part = Object.fromEntries(use.longDate.formatToParts(new Date(at)).map(({ type, value }) => [type, value]));
  return `${part.weekday}, ${part.day} ${part.month} ${part.year}`;
}

/** "Dubai", "New York". */
export const placeOf = (zone: string) => (zone === "Asia/Calcutta" ? "Kolkata" : (zone.split("/").at(-1) ?? zone).replaceAll("_", " "));
/** "GMT+5:30" now, which changes with summer time in some places. */
export function offsetOf(zone: string, now = Date.now()) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(now).find((item) => item.type === "timeZoneName");
  return part?.value ?? "";
}
