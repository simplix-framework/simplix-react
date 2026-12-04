// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";

import { ListDetail } from "../../crud/patterns/list-detail";

afterEach(cleanup);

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
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toHaveProperty("textContent", "B");
    expect(scrollIntoView.mock.calls[0][0]).toEqual({ block: "nearest" });

    view.rerender(screenWith("list"));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView.mock.contexts[1]).toHaveProperty("textContent", "B");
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
});
