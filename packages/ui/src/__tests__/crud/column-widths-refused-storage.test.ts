import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readColumnWidths, writeColumnWidths } from "../../crud/list/column-widths";

const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

/** The storage as a browser told to block site data hands it out: reading the name throws. */
beforeEach(() => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    },
  });
});

afterEach(() => {
  if (own) Object.defineProperty(globalThis, "localStorage", own);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

describe("the column widths where the browser refuses its storage", () => {
  it("read as none, and a dragged width is not refused", () => {
    expect(readColumnWidths("visits")).toEqual({});
    expect(() => writeColumnWidths("visits", { name: 200 })).not.toThrow();
    expect(() => writeColumnWidths("visits", {})).not.toThrow();
  });
});
