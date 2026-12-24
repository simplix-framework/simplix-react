// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ListDetail, type ListDetailVariant } from "../../crud/patterns/list-detail";
import type { CrudView } from "../../crud/patterns/crud-search";

/** A window that can be narrowed and widened; `phone` answers `(max-width: 767px)`. */
let phone = false;
const listeners = new Set<() => void>();
const resizeTo = (next: boolean) =>
  act(() => {
    phone = next;
    listeners.forEach((listener) => listener());
  });

beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return phone && query.includes("max-width: 767px");
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  listeners.clear();
  vi.unstubAllGlobals();
});

const nothing = () => {};

function Screen({ variant, view }: { readonly variant: ListDetailVariant; readonly view: CrudView }) {
  const state = { selectedId: view === "list" || view === "new" ? null : "7", view: view === "list" ? ("empty" as const) : view, showDetail: nothing, showList: nothing, showNew: nothing, showEdit: nothing };
  return (
    <ListDetail variant={variant} activePanel={view === "list" ? "list" : "detail"}>
      <ListDetail.List>rows</ListDetail.List>
      <ListDetail.Detail>
        <ListDetail.ViewSwitch
          state={state}
          fade={{ displayedId: "7", style: {}, fading: false }}
          renderDetail={(id) => <p>record {id}</p>}
          renderNew={() => <input aria-label="name" />}
          renderEdit={() => <input aria-label="name" />}
        />
      </ListDetail.Detail>
    </ListDetail>
  );
}

const field = () => screen.getByLabelText("name") as HTMLInputElement;
const place = (): ListDetailVariant => {
  const dialog = document.querySelector("[role=dialog]");
  return dialog === null ? "panel" : dialog.matches("[data-slot=sheet-content]") || dialog.querySelector("[data-slot=crud-list-detail-drawer-body]") ? "drawer" : "dialog";
};

describe("a form open in a list-detail while the window crosses a phone's width", () => {
  for (const variant of ["panel", "drawer", "dialog"] as const) {
    for (const view of ["new", "edit"] as const) {
      it(`keeps its place, what was typed and the focus (${variant}, ${view})`, () => {
        render(<Screen variant={variant} view={view} />);
        const opened = field();
        fireEvent.change(opened, { target: { value: "Hong" } });
        act(() => opened.focus());
        for (const narrow of [true, false, true]) {
          resizeTo(narrow);
          expect(field()).toBe(opened);
          expect([opened.value, document.activeElement === opened, place()]).toEqual(["Hong", true, variant]);
        }
      });
    }

    it(`opened on a phone, keeps the page when the phone is turned (${variant})`, () => {
      phone = true;
      render(<Screen variant={variant} view="new" />);
      const opened = field();
      fireEvent.change(opened, { target: { value: "Hong" } });
      resizeTo(false);
      expect(field()).toBe(opened);
      expect([opened.value, place()]).toEqual(["Hong", "panel"]);
    });
  }

  it("is placed by the width of the moment once the form is closed, and again for the next form", () => {
    const { rerender } = render(<Screen variant="dialog" view="new" />);
    resizeTo(true);
    expect(place()).toBe("dialog");
    rerender(<Screen variant="dialog" view="detail" />);
    expect([place(), screen.getByText("record 7").tagName]).toEqual(["panel", "P"]);
    rerender(<Screen variant="dialog" view="edit" />);
    resizeTo(false);
    expect(place()).toBe("panel");
    rerender(<Screen variant="dialog" view="detail" />);
    expect(place()).toBe("dialog");
  });

  it("moves at once when the reader picks another presentation, and moves a record that is only read", () => {
    const { rerender } = render(<Screen variant="dialog" view="new" />);
    rerender(<Screen variant="drawer" view="new" />);
    expect(place()).toBe("drawer");
    rerender(<Screen variant="drawer" view="detail" />);
    resizeTo(true);
    expect(place()).toBe("panel");
  });
});
