/** Times are kept in UTC and shown in India's time. */
const ZONE = "Asia/Kolkata";
const day = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE });
const time = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, hour: "numeric", minute: "2-digit" });
const date = new Intl.DateTimeFormat("en-IN", { timeZone: ZONE, day: "numeric", month: "short" });

/** The date in India, as 2026-12-16. */
export const dayKey = (at: string | number | Date) => day.format(new Date(at));
export const daysAgoKey = (days: number, now = Date.now()) => dayKey(now - days * 86_400_000);
export const formatTime = (at: string) => time.format(new Date(at));
const hour = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", hourCycle: "h23" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** "16:31", which spreadsheets read as a time. */
export const clockTime = (at: string) => clock.format(new Date(at));
/** The hour in India, 0 to 23. */
export const hourOf = (at: string) => Number(hour.format(new Date(at)));
export const formatDate = (at: string) => date.format(new Date(at));

/** Whole days from today to a date such as an expiry. Negative when it has passed. */
export const daysUntil = (dateKey: string, now = Date.now()) => Math.round((Date.parse(dateKey) - Date.parse(dayKey(now))) / 86_400_000);

export const addDays = (dateKey: string, days: number) => new Date(Date.parse(dateKey) + days * 86_400_000).toISOString().slice(0, 10);
