import { describe, expect, it } from "vitest";

import { recordIsAbsent, recordIsOutOfScope } from "../read-failed.js";

const answered = (status: number, rest: Record<string, unknown> = {}) => Object.assign(new Error("refused"), { status, ...rest });

describe("recordIsAbsent", () => {
  it("is true for a 404 alone among the statuses", () => {
    expect(recordIsAbsent(answered(404))).toBe(true);
    for (const status of [400, 403, 409, 500, 503]) expect(recordIsAbsent(answered(status))).toBe(false);
  });

  it("is true for a SimpliX read that found nothing: an envelope of type FAILURE with no code", () => {
    // The controller answers 200, which the envelope reader turns into an error of status 400.
    expect(recordIsAbsent(answered(400, { type: "FAILURE", errorCode: undefined }))).toBe(true);
    expect(recordIsAbsent({ type: "FAILURE", message: "Visit not found" })).toBe(true);
  });

  it("is false for a refusal or a breakdown, which names its code or is an ERROR", () => {
    expect(recordIsAbsent(answered(400, { type: "FAILURE", errorCode: "GEN_CONFLICT" }))).toBe(false);
    expect(recordIsAbsent(answered(500, { type: "ERROR" }))).toBe(false);
    expect(recordIsAbsent(new TypeError("Failed to fetch"))).toBe(false);
    expect(recordIsAbsent(null)).toBe(false);
  });
});

describe("recordIsOutOfScope", () => {
  it("is true for a 403 alone", () => {
    expect(recordIsOutOfScope(answered(403))).toBe(true);
    expect(recordIsOutOfScope(answered(404))).toBe(false);
  });
});
