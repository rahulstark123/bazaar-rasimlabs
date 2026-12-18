import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_ZONE, dayKey, formatTime, isTimeZone, offsetOf, placeOf, setTimeZone, timeZoneNow } from "@/lib/inventory/time";

describe("time zones", () => {
  afterEach(() => setTimeZone(DEFAULT_ZONE));
  const late = "2026-12-17T20:00:00.000Z";
  it("show India's time unless another zone is chosen", () => {
    expect(dayKey(late)).toBe("2026-12-18");
    setTimeZone("America/New_York");
    expect(timeZoneNow()).toBe("America/New_York");
    expect(dayKey(late)).toBe("2026-12-17");
    expect(formatTime(late)).toMatch(/3:00/);
  });
  it("keep the old zone when the name is wrong", () => {
    setTimeZone("Mars/Base");
    expect(timeZoneNow()).toBe(DEFAULT_ZONE);
    expect([isTimeZone("Asia/Dubai"), isTimeZone("Mars/Base"), isTimeZone("")]).toEqual([true, false, false]);
  });
  it("have a short name and offset", () => {
    expect(placeOf("America/New_York")).toBe("New York");
    expect(placeOf("Asia/Calcutta")).toBe("Kolkata");
    expect(offsetOf("Asia/Kolkata")).toBe("GMT+5:30");
  });
});
