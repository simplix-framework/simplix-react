// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";

import { ListDetail } from "../../crud/patterns/list-detail";

afterEach(cleanup);

const originalScrollIntoView = Element.prototype.scrollIntoView;
afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

/**
 * Opening the detail turns the list into a column that scrolls inside itself, and closing it hands
 * the scroll back to the page. Either way the row the reader was on is brought back into sight.
 */
describe("ListDetail keeps the reader's row in sight", () => {
  const screenWith = (activePanel: "list" | "detail") => (
    <ListDetail variant="panel" activePanel={activePanel}>
      <ListDetail.List>
        <table>
          <tbody>
            <tr data-part-active="false" data-testid="row-a"><td>A</td></tr>
            {/* The row is active while its detail is open, as a list marks it. */}
            <tr data-part-active={activePanel === "detail" ? "true" : "false"} data-testid="row-b"><td>B</td></tr>
          </tbody>
        </table>
      </ListDetail.List>
      <ListDetail.Detail>Detail</ListDetail.Detail>
    </ListDetail>
  );

  it("brings the active row back when the detail opens and when it closes", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const view = render(screenWith("list"));
    expect(scrollIntoView).not.toHaveBeenCalled();

    view.rerender(screenWith("detail"));
    expect(scrollIntoView).toHaveBeenCalled();
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("textContent", "B");
    expect(scrollIntoView.mock.calls.at(-1)?.[0]).toEqual({ block: "nearest" });
    const afterOpening = scrollIntoView.mock.calls.length;

    view.rerender(screenWith("list"));
    expect(scrollIntoView.mock.calls.length).toBeGreaterThan(afterOpening);
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("textContent", "B");
  });

  /** Runs the callbacks asked for, a frame at a time, on a screen of that many frames a second. */
  const frames = (rate = 60) => {
    let due: FrameRequestCallback[] = [];
    let now = 5000;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => due.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {
      due = [];
    });
    return (count: number) => {
      for (let at = 0; at < count; at++) {
        const asked = due;
        due = [];
        now += 1000 / rate;
        for (const callback of asked) callback(now);
      }
    };
  };
  afterEach(() => void vi.unstubAllGlobals());

  it.each([60, 240])("keeps the closed row in sight while the list takes its width back, and lets go of it after that (%i frames a second)", (rate) => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const run = frames(rate);
    const view = render(screenWith("detail"));
    view.rerender(screenWith("list"));
    scrollIntoView.mockClear();
    // The columns take 320ms, and what the list draws at its full width comes after that.
    const whileMoving = rate * 0.5;
    run(whileMoving);
    expect(scrollIntoView).toHaveBeenCalledTimes(whileMoving);
    expect(new Set(scrollIntoView.mock.contexts.map((one) => (one as HTMLElement).dataset.testid))).toEqual(new Set(["row-b"]));
    run(rate);
    const settled = scrollIntoView.mock.calls.length;
    run(10);
    expect(scrollIntoView.mock.calls.length).toBe(settled);
  });

  it("brings the row a tree names back once the detail closes, ahead of the record that was open before", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const run = frames();
    /** The rows of a tree: `open` is the record whose detail stands beside it, `at` the node the reader is at. */
    const treeWith = (activePanel: "list" | "detail", { open, at }: { open?: string; at?: string }) => (
      <ListDetail variant="panel" activePanel={activePanel}>
        <ListDetail.List>
          {["a", "b", "new"].map((id) => (
            <div key={id} data-testid={id} data-part-active={id === open} data-revealed={id === at || undefined} />
          ))}
        </ListDetail.List>
        <ListDetail.Detail>Detail</ListDetail.Detail>
      </ListDetail>
    );
    const rowsScrolledTo = () => {
      run(2);
      const ids = new Set(scrollIntoView.mock.contexts.map((one) => (one as HTMLElement).dataset.testid));
      scrollIntoView.mockClear();
      return [...ids];
    };
    const view = render(treeWith("list", {}));
    view.rerender(treeWith("detail", { open: "b", at: "b" }));
    view.rerender(treeWith("list", { at: "b" }));
    expect(rowsScrolledTo()).toEqual(["b"]);
    // A new form is open beside the tree, and closes to it once its record was saved.
    view.rerender(treeWith("detail", { at: "b" }));
    view.rerender(treeWith("detail", { at: "new" }));
    rowsScrolledTo();
    view.rerender(treeWith("list", { at: "new" }));
    expect(rowsScrolledTo()).toEqual(["new"]);
    // The next form that opens leaves the node saved last alone.
    view.rerender(treeWith("detail", { at: "new" }));
    expect(rowsScrolledTo()).not.toContain("new");
  });

  it.each(["wheel", "touchstart", "pointerdown", "keydown"])("leaves the list to the reader who moves it meanwhile (%s)", (act) => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const run = frames();
    const view = render(screenWith("detail"));
    view.rerender(screenWith("list"));
    run(2);
    scrollIntoView.mockClear();
    window.dispatchEvent(new Event(act));
    run(10);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("does nothing when no row is active", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const view = render(
      <ListDetail variant="panel" activePanel="list">
        <ListDetail.List>List</ListDetail.List>
      </ListDetail>,
    );
    view.rerender(
      <ListDetail variant="panel" activePanel="detail">
        <ListDetail.List>List</ListDetail.List>
      </ListDetail>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("finds the row again when the list is drawn as cards beside the detail and as a table without it", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    // Beside the open detail the column is narrow and the list draws cards; alone it draws a table.
    const asCards = (activePanel: "list" | "detail") => (
      <ListDetail variant="panel" activePanel={activePanel}>
        <ListDetail.List>
          {activePanel === "detail" ? (
            <div>
              <div data-slot="crud-card" data-active="false" data-testid="list-row-a">A</div>
              <div data-slot="crud-card" data-active="true" data-testid="list-row-b">B</div>
            </div>
          ) : (
            <table>
              <tbody>
                <tr data-part-active="false" data-testid="list-row-a"><td>A</td></tr>
                <tr data-part-active="false" data-testid="list-row-b"><td>B</td></tr>
              </tbody>
            </table>
          )}
        </ListDetail.List>
        <ListDetail.Detail>Detail</ListDetail.Detail>
      </ListDetail>
    );
    const view = render(asCards("list"));

    view.rerender(asCards("detail"));
    await waitFor(() => expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("tagName", "DIV"));
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("textContent", "B");

    view.rerender(asCards("list"));
    await waitFor(() => expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("tagName", "TR"));
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveProperty("textContent", "B");
  });
});
