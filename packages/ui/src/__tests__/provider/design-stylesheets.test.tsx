// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { Design } from "../../design/design";
import { UIProvider } from "../../provider/ui-provider";

afterEach(cleanup);

describe("UIProvider design stylesheets", () => {
  it("adds a design's stylesheets, then switches the document to it, and undoes both on unmount", async () => {
    let resolve!: (sheets: readonly string[]) => void;
    const design: Design = { id: "probe", load: () => new Promise((r) => (resolve = r)) };
    const { unmount } = render(<UIProvider design={design}><span /></UIProvider>);
    expect(document.documentElement.getAttribute("data-design")).toBeNull();
    await act(async () => resolve([".probe{color:red}"]));
    expect(document.documentElement.getAttribute("data-design")).toBe("probe");
    expect(document.querySelectorAll("style[data-design-stylesheet=probe]")).toHaveLength(1);
    unmount();
    expect(document.documentElement.getAttribute("data-design")).toBeNull();
    expect(document.querySelectorAll("style[data-design-stylesheet=probe]")).toHaveLength(0);
  });

  it("appends a design's stylesheets to the head when the body names no stylesheet", async () => {
    let resolve!: (sheets: readonly string[]) => void;
    const design: Design = { id: "probe", load: () => new Promise((r) => (resolve = r)) };
    render(<UIProvider design={design}><span /></UIProvider>);
    await act(async () => resolve([".a{color:red}", ".b{color:blue}"]));
    const sheets = [...document.querySelectorAll("style[data-design-stylesheet=probe]")];
    expect(sheets.map((el) => el.parentElement)).toEqual([document.head, document.head]);
    expect(sheets.map((el) => el.textContent)).toEqual([".a{color:red}", ".b{color:blue}"]);
  });

  it("puts a design's stylesheets after the stylesheet a page names in its body, in their order", async () => {
    // A page that paints its start state first names its stylesheet at the end of the body. A design
    // stylesheet in the head would precede it, declare its layers first and lose to the page's rules.
    const first = document.createElement("link");
    first.rel = "stylesheet";
    const last = document.createElement("link");
    last.rel = "stylesheet";
    const gate = document.createElement("script");
    document.body.append(first, last, gate);
    try {
      let resolve!: (sheets: readonly string[]) => void;
      const design: Design = { id: "probe", load: () => new Promise((r) => (resolve = r)) };
      const { unmount } = render(<UIProvider design={design}><span /></UIProvider>);
      await act(async () => resolve([".a{color:red}", ".b{color:blue}"]));
      const sheets = [...document.querySelectorAll("style[data-design-stylesheet=probe]")];
      expect(sheets.map((el) => el.textContent)).toEqual([".a{color:red}", ".b{color:blue}"]);
      expect(last.nextElementSibling).toBe(sheets[0]);
      expect(sheets[0]?.nextElementSibling).toBe(sheets[1]);
      expect(sheets[1]?.nextElementSibling).toBe(gate);
      for (const el of sheets) {
        expect(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
      unmount();
      expect(document.querySelectorAll("style[data-design-stylesheet=probe]")).toHaveLength(0);
    } finally {
      first.remove();
      last.remove();
      gate.remove();
    }
  });

  it("sets a design without stylesheets at once", () => {
    render(<UIProvider design={{ id: "classic" }}><span /></UIProvider>);
    expect(document.documentElement.getAttribute("data-design")).toBe("classic");
  });
});
