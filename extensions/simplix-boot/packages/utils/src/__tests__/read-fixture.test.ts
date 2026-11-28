import { describe, expect, it } from "vitest";
import type { LabeledEnumValue } from "../labeled-enum-value.js";
import { readFixture } from "../read-fixture.js";
import { resolveBootEnum } from "../resolve-boot-enum.js";

interface VisitDTO {
  visitId?: string;
  status?: LabeledEnumValue<"REQUESTED" | "APPROVED">;
  participants?: Array<{ name?: string; presence?: LabeledEnumValue<"EXPECTED" | "ARRIVED"> }>;
}

describe("readFixture", () => {
  it("reads a record written with constants as the record the server answers with", () => {
    const visit = readFixture<VisitDTO>({ status: "APPROVED", participants: [{ presence: "ARRIVED" }] });
    // The code under test reads the enum through resolveBootEnum, which takes both shapes.
    expect(resolveBootEnum(visit.status)).toBe("APPROVED");
    expect(resolveBootEnum(visit.participants?.[0]?.presence)).toBe("ARRIVED");
  });

  it("refuses a constant the enum does not hold and a field the record does not have", () => {
    // @ts-expect-error "CLOSED" is not a member of the status
    readFixture<VisitDTO>({ status: "CLOSED" });
    // @ts-expect-error the record has no such field
    readFixture<VisitDTO>({ visitid: "v-1" });
    expect(true).toBe(true);
  });
});
