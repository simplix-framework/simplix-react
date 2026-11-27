import { describe, expect, it } from "vitest";
import { resolveBootEnum } from "../resolve-boot-enum.js";
import type { LabeledEnumValue, Written } from "../labeled-enum-value.js";

type Status = "ACTIVE" | "RETIRED";

describe("LabeledEnumValue", () => {
  it("resolves to the value the server put in `value`", () => {
    const status: LabeledEnumValue<Status> = { value: "ACTIVE", label: "활성" };
    expect(resolveBootEnum(status)).toBe("ACTIVE");
  });

  it("still round-trips a bare string, which is the other shape the wire carries", () => {
    expect(resolveBootEnum("RETIRED")).toBe("RETIRED");
  });

  it("narrows `value` to the union, so a wrong member is a type error not a runtime surprise", () => {
    const status: LabeledEnumValue<Status> = { value: "RETIRED", label: "폐기" };
    // @ts-expect-error "PENDING" is not a member of Status
    const wrong: LabeledEnumValue<Status> = { value: "PENDING", label: "대기" };
    expect(status.value).toBe("RETIRED");
    expect(resolveBootEnum(wrong)).toBe("PENDING");
  });
});

describe("Written", () => {
  interface StepDTO {
    role?: LabeledEnumValue<"HOST" | "SECURITY">;
    note?: string;
  }
  interface SaveDTO {
    status: LabeledEnumValue<Status>;
    name: string;
    limit?: number;
    names: Record<string, string>;
    steps?: StepDTO[];
  }

  it("takes each enum as its constant, in the record, in a nested record and in a list", () => {
    const body: Written<SaveDTO> = { status: "ACTIVE", name: "A", names: { en: "A" }, steps: [{ role: "SECURITY", note: "n" }, {}] };
    expect(body.status).toBe("ACTIVE");
    expect(body.steps?.[0]?.role).toBe("SECURITY");
  });

  it("refuses the labeled object, a constant outside the enum, and a field of another type", () => {
    // @ts-expect-error a written body sets the constant, not the object a response carries
    const labeled: Written<SaveDTO> = { status: { value: "ACTIVE", label: "Active" }, name: "A", names: {} };
    // @ts-expect-error "PENDING" is not a member of Status
    const wrong: Written<SaveDTO> = { status: "PENDING", name: "A", names: {} };
    // @ts-expect-error the other fields keep their types
    const mistyped: Written<SaveDTO> = { status: "ACTIVE", name: 1, names: {} };
    // @ts-expect-error a required field stays required
    const partial: Written<SaveDTO> = { status: "ACTIVE", names: {} };
    expect([labeled, wrong, mistyped, partial]).toHaveLength(4);
  });
});
