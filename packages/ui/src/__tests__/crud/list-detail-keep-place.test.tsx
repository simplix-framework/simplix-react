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
