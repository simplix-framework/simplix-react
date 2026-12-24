// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ActionBar, foldToFit, layoutActionBar } from "../../crud/shared/action-bar";
import { CrudDetail } from "../../crud/detail/crud-detail";

afterEach(cleanup);

const keys = (names: string[], low: string[] = []) => names.map((key) => ({ key, low: low.includes(key) }));

describe("layoutActionBar", () => {
  const actions = keys(["resume", "suspend", "retire"]);
  const widths = [80, 80, 80];

  it("keeps one line while both groups fit side by side", () => {
    expect(layoutActionBar({ room: 600, actions, widths, leading: 0, standard: 200, more: 40 })).toEqual({ stack: false, folded: [] });
  });

  it("folds from the end and keeps one line when the groups would meet", () => {
    // 240 + 8 + 200 > 400; beside the standard group 192 is left: retire goes (160 + 40 = 200 > 192),
    // then suspend (80 + 40 = 120).
    expect(layoutActionBar({ room: 400, actions, widths, leading: 0, standard: 200, more: 40 })).toEqual({ stack: false, folded: ["retire", "suspend"] });
  });

  it("folds only what the line needs", () => {
    // 240 + 8 + 200 > 420; 212 left beside the standard group: retire goes (160 + 40 = 200 ≤ 212).
    expect(layoutActionBar({ room: 420, actions, widths, leading: 0, standard: 200, more: 40 })).toEqual({ stack: false, folded: ["retire"] });
  });

  it("takes two lines only when even the menu alone cannot stand beside the standard group", () => {
    // 40 + 8 + 200 > 230: two lines, and the leading line of 230 holds every action but retire.
    expect(layoutActionBar({ room: 230, actions, widths, leading: 0, standard: 200, more: 40 })).toEqual({ stack: true, folded: ["retire"] });
  });

  it("takes two lines on a phone whenever something leads, however wide the room", () => {
    expect(layoutActionBar({ stacked: true, room: 1200, actions, widths, leading: 0, standard: 200, more: 40 })).toEqual({ stack: true, folded: [] });
  });

  it("keeps one line on a phone with nothing leading", () => {
    expect(layoutActionBar({ stacked: true, room: 1200, actions: [], widths: [], leading: 0, standard: 200, more: 40 })).toEqual({ stack: false, folded: [] });
  });

  it("draws one line with nothing leading, whatever the room", () => {
    expect(layoutActionBar({ room: 100, actions: [], widths: [], leading: 0, standard: 300, more: 40 })).toEqual({ stack: false, folded: [] });
  });
});

describe("foldToFit", () => {
  it("folds the low actions first, from the end, then the rest from the end", () => {
    const actions = keys(["a", "b", "c", "d"], ["b"]);
    // 4 × 50 = 200; the room takes 2 buttons and the 「⋯」.
    expect(foldToFit(actions, [50, 50, 50, 50], 0, 40, 140)).toEqual(["b", "d"]);
  });

  it("folds nothing when everything fits", () => {
    expect(foldToFit(keys(["a", "b"]), [50, 50], 0, 40, 100)).toEqual([]);
  });
});

describe("ActionBar", () => {
  it("draws delete, commit and close joined in that order at the end", () => {
    render(
      <ActionBar
        actions={[{ key: "resume", label: "Resume", tone: "emphasis" }]}
        remove={{ label: "Delete" }}
        confirm={{ label: "Edit" }}
        exit={{ label: "Close" }}
      />,
    );
    const remove = screen.getByRole("button", { name: "Delete" });
    const edit = screen.getByRole("button", { name: "Edit" });
    const close = screen.getByRole("button", { name: "Close" });
    const resume = screen.getByRole("button", { name: "Resume" });
    expect(remove.parentElement).toBe(edit.parentElement);
    expect(edit.parentElement).toBe(close.parentElement);
    expect([...remove.parentElement!.children]).toEqual([remove, edit, close]);
    expect(resume.parentElement).not.toBe(remove.parentElement);
    expect(resume.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(remove.getAttribute("data-part-tone")).toBe("remove");
    expect(edit.getAttribute("data-part-tone")).toBe("confirm");
    expect(close.getAttribute("data-part-tone")).toBe("plain");
    expect(resume.getAttribute("data-part-tone")).toBe("emphasis");
  });

  it("keeps the standard group at the end when nothing leads", () => {
    render(<ActionBar confirm={{ label: "Save" }} exit={{ label: "Cancel" }} />);
    const bar = screen.getByRole("button", { name: "Save" }).closest("[data-slot=action-bar]");
    expect(bar?.getAttribute("data-lone")).toBe("true");
  });
});

describe("CrudDetail.DefaultActions on the bar", () => {
  it("leads with Back and ends with Delete, Edit", () => {
    render(<CrudDetail.DefaultActions onBack={() => {}} onDelete={() => {}} onEdit={() => {}} backLabel="Back" deleteLabel="Delete" editLabel="Edit" />);
    const back = screen.getByRole("button", { name: "Back" });
    const remove = screen.getByRole("button", { name: "Delete" });
    expect(back.parentElement).not.toBe(remove.parentElement);
    expect(back.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws the record's own actions in the leading group", () => {
    render(
      <CrudDetail.DefaultActions
        onClose={() => {}}
        onEdit={() => {}}
        closeLabel="Close"
        editLabel="Edit"
        actions={[{ key: "suspend", label: "Suspend" }]}
      />,
    );
    const suspend = screen.getByRole("button", { name: "Suspend" });
    const edit = screen.getByRole("button", { name: "Edit" });
    const close = screen.getByRole("button", { name: "Close" });
    expect(suspend.parentElement).not.toBe(edit.parentElement);
    expect([...edit.parentElement!.children]).toEqual([edit, close]);
  });
});

describe("a verb of the bar that cannot be pressed", () => {
  it("stands in the tab order with its reason, and a glyph alone names itself first", () => {
    render(
      <ActionBar
        actions={[
          { key: "restore", label: "Restore", disabled: true, disabledReason: "The card is in use." },
          { key: "print", label: "Print", icon: <i />, iconOnly: true, disabled: true, disabledReason: "No printer." },
          { key: "retire", label: "Retire", disabled: true },
        ]}
        confirm={{ label: "Edit", disabled: true, disabledReason: "The card is retired." }}
      />,
    );
    const read = (name: string) => {
      const one = screen.getAllByRole("button", { name })[0] as HTMLButtonElement;
      return [one.disabled, one.getAttribute("aria-description")];
    };
    expect(read("Restore")).toEqual([false, "The card is in use."]);
    expect(read("Print")).toEqual([false, "Print: No printer."]);
    expect(read("Retire")).toEqual([true, null]);
    expect(read("Edit")).toEqual([false, "The card is retired."]);
  });
});
