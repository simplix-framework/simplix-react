import { describe, expect, it } from "vitest";

import { zoneNameParts } from "../datetime/browser-zone-label";
import { calendarDayText } from "../datetime/zone-bounds";
import { zoneClockOf, zoneDateText } from "../datetime/zone-time";

describe("zoneClockOf", () => {
  it("writes the zone's HH:mm", () => {
    expect(zoneClockOf("Asia/Seoul", "2026-10-22T00:40:07Z")).toBe("09:40");
  });

  it("writes the seconds when asked", () => {
    expect(zoneClockOf("Asia/Seoul", "2026-10-22T00:40:07Z", { seconds: true })).toBe("09:40:07");
    expect(zoneClockOf("America/New_York", new Date(Date.UTC(2026, 9, 22, 0, 40, 0)), { seconds: true })).toBe("20:40:00");
  });

  it("is null for an unset or malformed instant", () => {
    expect(zoneClockOf("Asia/Seoul", undefined, { seconds: true })).toBeNull();
    expect(zoneClockOf("Asia/Seoul", "not a date")).toBeNull();
  });
});

describe("sentence dates", () => {
  it("writes a calendar day and an instant's day in one form per language", () => {
    expect(calendarDayText("2027-03-14", "en")).toBe("Mar 14, 2027");
    expect(zoneDateText("Asia/Seoul", "2027-03-14T05:00:00Z", "en")).toBe("Mar 14, 2027");
    expect(calendarDayText("2027-03-14", "ko")).toBe("2027. 3. 14.");
    expect(zoneDateText("Asia/Seoul", "2027-03-14T05:00:00Z", "ko")).toBe("2027. 3. 14.");
  });

  it("reads a calendar day from its own components, whatever the zone", () => {
    expect(calendarDayText("2027-01-01", "en")).toBe("Jan 1, 2027");
    expect(calendarDayText("2027-01-01T00:00:00+09:00", "en")).toBe("Jan 1, 2027");
  });

  it("takes an instant's day in the zone named", () => {
    expect(zoneDateText("Asia/Seoul", "2027-03-14T15:30:00Z", "en")).toBe("Mar 15, 2027");
    expect(zoneDateText("America/New_York", "2027-03-14T15:30:00Z", "en")).toBe("Mar 14, 2027");
  });

  it("writes the figures alone in the numeric style", () => {
    expect(zoneDateText("Asia/Seoul", "2027-03-14T15:30:00Z", "ko", "numeric")).toBe("2027. 3. 15.");
    expect(zoneDateText("America/New_York", "2027-03-14T15:30:00Z", "en", "numeric")).toBe("3/14/2027");
  });

  it("is null when the value is unset or malformed", () => {
    expect(calendarDayText(undefined, "en")).toBeNull();
    expect(calendarDayText("2027-xx-14", "en")).toBeNull();
    expect(zoneDateText("Asia/Seoul", undefined, "en")).toBeNull();
  });
});

describe("zoneNameParts", () => {
  it("gives the zone's name in the locale and the offset apart", () => {
    expect(zoneNameParts("Asia/Seoul", "ko", new Date("2026-11-11T00:00:00Z"))).toEqual({
      name: "한국 표준시",
      offset: "UTC+09:00",
    });
  });

  it("takes the offset in force at the moment asked about", () => {
    expect(zoneNameParts("America/New_York", "en", new Date("2026-07-01T12:00:00Z")).offset).toBe("UTC-04:00");
    expect(zoneNameParts("America/New_York", "en", new Date("2026-01-15T12:00:00Z")).offset).toBe("UTC-05:00");
  });

  it("writes a zone that is not on the hour", () => {
    expect(zoneNameParts("Asia/Kolkata", "en", new Date("2026-01-15T12:00:00Z")).offset).toBe("UTC+05:30");
    expect(zoneNameParts("America/St_Johns", "en", new Date("2026-01-15T12:00:00Z")).offset).toBe("UTC-03:30");
  });
});
