// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { ActionBar, ActionBarStackProvider, foldToFit, layoutActionBar, type ActionBarProps } from "../../crud/shared/action-bar";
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

  it("keeps the first action on its line with its label cut, where the label alone is too wide", () => {
    const named = keys(["checkIn", "reject"]);
    // 420 of 358: the menu takes 49 of the line and the first action the rest of it.
    expect(layoutActionBar({ stacked: true, room: 358, actions: named, widths: [420, 80], leading: 0, standard: 200, more: 49 })).toEqual({ stack: true, folded: ["reject"], cut: "checkIn" });
    expect(layoutActionBar({ stacked: true, room: 358, actions: keys(["checkIn"]), widths: [420], leading: 0, standard: 200, more: 49 })).toEqual({ stack: true, folded: [], cut: "checkIn" });
    // Beside the standard group too, while a readable piece of it fits.
    expect(layoutActionBar({ room: 400, actions: named, widths: [420, 80], leading: 0, standard: 200, more: 49 })).toEqual({ stack: false, folded: ["reject"], cut: "checkIn" });
    expect(layoutActionBar({ room: 300, actions: named, widths: [420, 80], leading: 0, standard: 200, more: 49 })).toEqual({ stack: false, folded: ["reject", "checkIn"] });
  });

  it("gives a sentence that leaves the first action no room a line of its own, and wraps it there", () => {
    const cancel = keys(["cancelReservation"]);
    // 440 of 353 (a reserved change on a phone): the sentence was cut at the edge and the action stood outside it.
    expect(layoutActionBar({ stacked: true, room: 353, actions: cancel, widths: [90], leading: 440, standard: 200, more: 49 })).toEqual({ stack: true, folded: [], leadAlone: true });
    // Narrower than the bar, and still too wide for the action beside it.
    expect(layoutActionBar({ stacked: true, room: 353, actions: cancel, widths: [90], leading: 300, standard: 200, more: 49 })).toEqual({ stack: true, folded: [], leadAlone: true });
    expect(layoutActionBar({ stacked: true, room: 353, actions: [], widths: [], leading: 440, standard: 200, more: 49 })).toEqual({ stack: true, folded: [], leadAlone: true });
    // A count of changes shares the line, and what folds is what folded before.
    expect(layoutActionBar({ stacked: true, room: 353, actions: keys(["a", "b", "c"]), widths: [110, 110, 110], leading: 80, standard: 200, more: 49 })).toEqual({ stack: true, folded: ["c"] });
    // Off a phone the one line stays while the menu stands beside the standard group.
    expect(layoutActionBar({ room: 1000, actions: cancel, widths: [90], leading: 440, standard: 200, more: 49 })).toEqual({ stack: false, folded: [] });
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

describe("a second way to commit", () => {
  /** A bar of `room` pixels, whose buttons are ten pixels a letter; a filled group is as wide as the bar. */
  function layOut(room: () => number) {
    const width = (el: Element): number => {
      if (el.matches("[data-slot=action-bar-group]")) return (el as HTMLElement).dataset.fill === "true" ? room() : [...el.children].reduce((sum, one) => sum + width(one), 0);
      // The caller's nodes are as wide as their text, and as the bar on a line of their own.
      if (el.matches("[data-slot=action-bar-lead]")) return (el as HTMLElement).dataset.alone === "true" ? room() : (el.textContent?.length ?? 0) * 10;
      return el.matches("button") ? (el.textContent?.length || 4) * 10 : 0;
    };
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return width(this);
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(room);
  }
  let resized: (() => void)[] = [];
  beforeEach(() => {
    resized = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly run: () => void) {}
        // The open menu watches its own box, which this does not resize.
        observe(target: Element) {
          if (target.matches("[data-slot=action-bar]")) resized.push(this.run);
        }
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const names = () => screen.getAllByRole("button").map((one) => one.getAttribute("aria-label") ?? one.textContent);
  const openMenu = () => fireEvent.keyDown(screen.getByRole("button", { name: "common.moreActions" }), { key: "Enter" });
  const bar = (props: Partial<ActionBarProps> = {}) => <ActionBar confirmAlso={{ label: "Save only", onClick: also }} confirm={{ label: "Send", type: "submit" }} exit={{ label: "Cancel" }} {...props} />;
  const also = vi.fn();
  beforeEach(() => also.mockClear());

  it("keeps the caller's own node apart from the buttons after it, and gives it no distance where it stands alone", () => {
    const { rerender } = render(bar({ leading: <span>1 change</span>, actions: [{ key: "undo", label: "Undo" }] }));
    const lead = () => document.querySelector("[data-slot=action-bar-lead]");
    expect(lead()?.getAttribute("data-apart")).toBe("true");
    rerender(bar({ leading: <span>1 change</span> }));
    expect(lead()?.getAttribute("data-apart")).not.toBe("true");
  });

  it("puts a caller's sentence over the action it would push off a phone, and back beside it with the room", () => {
    let room = 350;
    layOut(() => room);
    const lead = () => document.querySelector("[data-slot=action-bar-lead]");
    render(
      <ActionBarStackProvider stack>
        <ActionBar leading={<span>{"A change is reserved. Cancel it first."}</span>} actions={[{ key: "undo", label: "Cancel it" }]} confirm={{ label: "Save" }} />
      </ActionBarStackProvider>,
    );
    expect(names()).toEqual(["Cancel it", "Save"]);
    expect(lead()?.getAttribute("data-alone")).toBe("true");
    expect(lead()?.getAttribute("data-over")).toBe("true");
    room = 900;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual(["Cancel it", "Save"]);
    expect(lead()?.getAttribute("data-alone")).toBe("false");
    expect(lead()?.getAttribute("data-apart")).toBe("true");
  });

  it("fades the name of a folded action that cannot be taken, and leaves its reason to be read", () => {
    layOut(() => 300);
    const reason = "A visit is still ahead.";
    render(
      <ActionBarStackProvider stack>
        <ActionBar actions={[{ key: "in", label: "Check in Bartholomew Cunningham-Hargreaves" }, { key: "erase", label: "Erase", disabled: true, disabledReason: reason }, { key: "merge", label: "Merge", disabled: true }]} exit={{ label: "Close" }} />
      </ActionBarStackProvider>,
    );
    openMenu();
    const entry = (name: string) => screen.getAllByRole("menuitem").find((one) => one.textContent?.startsWith(name))!;
    expect(entry("Erase").textContent).toBe(`Erase${reason}`);
    expect(entry("Erase").getAttribute("data-part-explained")).toBe("true");
    expect(entry("Erase").querySelector("[data-slot=action-bar-menu-item-name]")?.getAttribute("data-faded")).toBe("true");
    // With nothing to say the whole entry stays faded, as the menu draws it.
    expect(entry("Merge").getAttribute("data-part-explained")).not.toBe("true");
  });

  it("stands plain directly before the commit", () => {
    render(bar({ remove: { label: "Delete" } }));
    expect(names()).toEqual(["Delete", "Save only", "Send", "Cancel"]);
    const button = screen.getByRole("button", { name: "Save only" });
    expect(button.getAttribute("data-part-tone")).toBe("plain");
    expect(button.getAttribute("type")).toBe("button");
  });

  it("leaves the first action in sight with the whole label in its title, and whole again with the room", () => {
    let room = 300;
    layOut(() => room);
    const label = "Check in Bartholomew Cunningham-Hargreaves";
    render(<ActionBarStackProvider stack><ActionBar actions={[{ key: "in", label, tone: "emphasis" }, { key: "no", label: "Reject" }]} exit={{ label: "Close" }} /></ActionBarStackProvider>);
    expect(names()).toEqual([label, "common.moreActions", "Close"]);
    const first = screen.getByRole("button", { name: label });
    expect(first.getAttribute("title")).toBe(label);
    expect(first.getAttribute("data-part-cut")).toBe("true");
    expect(first.querySelector("[data-slot=action-bar-label]")?.textContent).toBe(label);
    room = 600;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual([label, "Reject", "Close"]);
    expect(screen.getByRole("button", { name: label }).getAttribute("title")).toBeNull();
  });

  it("goes into a menu in its place once the group is wider than the bar, and comes back with the room", () => {
    let room = 180;
    layOut(() => room);
    // 90 + 40 + 60 = 190 of 180.
    render(bar());
    expect(names()).toEqual(["common.moreActions", "Send", "Cancel"]);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Save only" }));
    expect(also).toHaveBeenCalledOnce();
    room = 200;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual(["Save only", "Send", "Cancel"]);
  });

  it("takes the way out into the menu after it where the two left are still wider than the bar", () => {
    let room = 130;
    layOut(() => room);
    const onCancel = vi.fn();
    // The menu, 40 and 60 are wider than 130, as 「招待して承認申請」 and 「キャンセル」 are on a phone of 360.
    render(bar({ exit: { label: "Cancel", onClick: onCancel } }));
    expect(names()).toEqual(["common.moreActions", "Send"]);
    openMenu();
    expect(screen.getAllByRole("menuitem").map((one) => one.textContent)).toEqual(["Save only", "Cancel"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    room = 200;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual(["Save only", "Send", "Cancel"]);
  });

  it("is read by what its group needs on a phone, where the group fills the line", () => {
    let room = 300;
    layOut(() => room);
    render(<ActionBarStackProvider stack>{bar()}</ActionBarStackProvider>);
    expect(names()).toEqual(["Save only", "Send", "Cancel"]);
    // Read filled, the group would have needed the 300 it had, and folded here with 50 to spare.
    room = 240;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual(["Save only", "Send", "Cancel"]);
    room = 180;
    act(() => resized.forEach((run) => run()));
    expect(names()).toEqual(["common.moreActions", "Send", "Cancel"]);
    expect(document.querySelector("[data-slot=action-bar-group]")?.getAttribute("data-fill")).toBe("true");
  });

  it("joins the menu of the leading group where that one is drawn", () => {
    layOut(() => 180);
    render(bar({ actions: [{ key: "a", label: "Preview it" }, { key: "b", label: "Copy the whole" }] }));
    expect(names().filter((name) => name === "common.moreActions")).toHaveLength(1);
    openMenu();
    expect(screen.getAllByRole("menuitem").map((one) => one.textContent)).toEqual(["Copy the whole", "Save only"]);
  });

  it("says on the menu's button that it runs, since the menu is shut by then", () => {
    layOut(() => 180);
    const { rerender } = render(bar());
    rerender(bar({ confirmAlso: { label: "Save only", loading: true, loadingText: "Saving" } }));
    const more = screen.getByRole("button", { name: "common.moreActions" });
    expect(more.getAttribute("aria-busy")).toBe("true");
    expect((more as HTMLButtonElement).disabled).toBe(true);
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
