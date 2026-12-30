// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import en from "../../../locales/en.json";
import { SEARCHED_LIST_PAUSE_MS } from "../../../base/inputs/searched-list-status";
import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../../fields/form/tree-select-field";

/** The keys of a tree of organizations with their people, once something was typed: only people can be picked. */

const adapter = new I18nextAdapter({
  defaultLocale: "en",
  fallbackLocale: "en",
  locales: [{ code: "en", name: "English", englishName: "English" }],
  resources: { en: { "simplix/ui": en } },
});
beforeAll(() => adapter.initialize());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

interface Node {
  readonly id: string;
  readonly name: string;
  readonly org?: true;
  readonly children?: Node[];
}
const TREE: Node[] = [
  {
    id: "hq",
    name: "Company",
    org: true,
    children: [
      { id: "s", name: "Sales", org: true, children: [{ id: "u1", name: "Kim Minji" }, { id: "u2", name: "Lee" }] },
      { id: "d", name: "Design", org: true, children: [{ id: "u3", name: "Kim Suho" }] },
    ],
  },
];
/** An organization whose only person cannot be picked now stands ahead of one with a person who can. */
const REFUSED: Node[] = [
  { id: "a", name: "Kim Bureau", org: true, children: [{ id: "u8", name: "Kim Yuna" }] },
  { id: "b", name: "Kim Office", org: true, children: [{ id: "u9", name: "Kim Jihun" }] },
];
const common = { label: "Host", treeData: TREE, getDisplayName: (node: Node) => node.name, isBranch: (node: Node) => node.org === true, isSelectable: (node: Node) => node.org !== true };
const picked = vi.fn();
const FIELDS = [
  ["TreeSelectField", () => <TreeSelectField<Node> {...common} value={null} onChange={picked} />],
  ["TreeMultiSelectField", () => <TreeMultiSelectField<Node> {...common} value={[]} onChange={picked} />],
  ["TreeMultiSelectField that cascades", () => <TreeMultiSelectField<Node> {...common} value={[]} onChange={picked} selectionMode="leaf-cascade" />],
] as const;

function search(text: string): HTMLElement {
  fireEvent.click(screen.getByRole("combobox"));
  const box = within(screen.getByRole("dialog")).getByRole("searchbox");
  box.focus();
  if (text) fireEvent.change(box, { target: { value: text } });
  return box;
}
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
/** What a reader who listens hears of the row the focus is on. */
const at = () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent;

describe.each(FIELDS)("the arrows after a search: %s", (_name, field) => {
  const draw = () => render(<I18nProvider adapter={adapter}>{field()}</I18nProvider>);

  it("go to the people who were found and pass over their organizations", () => {
    draw();
    const box = search("kim");
    press("ArrowDown");
    expect(at()).toBe("Kim Minji");
    press("ArrowDown");
    expect(at()).toBe("Kim Suho");
    press("ArrowDown");
    expect(at()).toBe("Kim Suho");
    press("Home");
    expect(at()).toBe("Kim Minji");
    press("ArrowUp");
    expect(document.activeElement).toBe(box);
  });

  it("go to the people of an organization the text names", () => {
    draw();
    search("sales");
    press("ArrowDown");
    expect(at()).toBe("Kim Minji");
  });

  it("fold nothing away by Enter on an organization, which leads to the person under it", () => {
    draw();
    search("kim");
    press("ArrowDown");
    press("ArrowLeft");
    expect(at()).toBe("Sales");
    press("Enter");
    expect(at()).toBe("Kim Minji");
    fireEvent.click(screen.getByText("Sales"));
    expect(screen.getByText("Kim Minji")).toBeTruthy();
    expect(picked).not.toHaveBeenCalled();
  });

  it("stay at an organization with nobody to pick, whose Enter leads to no other one", () => {
    render(<I18nProvider adapter={adapter}><TreeSelectField<Node> {...common} treeData={REFUSED} getDisabledReason={(node) => (node.id === "u8" ? "On leave" : undefined)} value={null} onChange={picked} /></I18nProvider>);
    search("kim");
    act(() => screen.getByText("Kim Bureau").closest("button")!.focus());
    press("Enter");
    expect(at()).toBe("Kim Bureau");
    expect(screen.getByText("Kim Yuna")).toBeTruthy();
  });

  it("go over every row while nothing is typed", () => {
    draw();
    search("");
    press("ArrowDown");
    expect(at()).toBe("Company");
    press("ArrowDown");
    expect(at()).toBe("Sales");
  });

  it("are told how many people there are, without their organizations", () => {
    vi.useFakeTimers();
    draw();
    search("kim");
    act(() => void vi.advanceTimersByTime(SEARCHED_LIST_PAUSE_MS));
    expect(within(screen.getByRole("dialog")).getAllByRole("status")[0]?.textContent).toBe("2 in the list");
  });
});
