import { describe, expect, it } from "vitest";

import { createdRecordId } from "../../crud/shared/created-record-id";

describe("createdRecordId", () => {
  it("reads the id of the record a create answered with, as the address takes it", () => {
    expect(createdRecordId({ productId: "p-1", name: "Tea" }, "productId")).toBe("p-1");
    expect(createdRecordId({ id: 42 }, "id")).toBe("42");
  });

  it("reads the record under an envelope the hook did not open", () => {
    expect(createdRecordId({ data: { productId: "p-2" }, status: 201 }, "productId")).toBe("p-2");
    expect(createdRecordId({ type: "SUCCESS", body: { productId: "p-3" } }, "productId")).toBe("p-3");
  });

  it("takes the answer's own id before one an inner object holds", () => {
    expect(createdRecordId({ id: "outer", data: { id: "inner" } }, "id")).toBe("outer");
  });

  it("answers nothing where the create named no record, so the caller returns to the list", () => {
    for (const answer of [undefined, null, "", "p-1", 7, [], [{ id: "x" }], {}, { id: "" }, { id: null }, { id: Number.NaN }, { id: { nested: 1 } }, { data: null }, { body: [] }]) {
      expect(createdRecordId(answer, "id"), JSON.stringify(answer)).toBeUndefined();
    }
  });
});
