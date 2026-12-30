// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../../fields/form/tree-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
  kind: "org" | "staff";
  reason?: string;
  children?: Node[];
}

const TREE: Node[] = [
  {
    id: "hq",
    name: "HQ",
    kind: "org",
    children: [
      {
        id: "s1",
        name: "Sales",
        kind: "org",
        children: [
          { id: "u1", name: "Kim Minji", kind: "staff" },
          { id: "u2", name: "Lee Jun", kind: "staff", reason: "No channel" },
          { id: "u3", name: "Kim Sora", kind: "staff" },
        ],
      },
      { id: "s2", name: "Lab", kind: "org", children: [{ id: "u4", name: "Park", kind: "staff" }] },
    ],
  },
];

const RULES = {
  treeData: TREE,
  getDisplayName: (n: Node) => n.name,
  isBranch: (n: Node) => n.kind === "org",
  isSelectable: (n: Node) => n.kind === "staff",
  getDisabledReason: (n: Node) => n.reason,
};

function One() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <TreeSelectField<Node> label="Host" value={value} onChange={setValue} {...RULES} />
      <output data-testid="value">{value ?? ""}</output>
    </>
  );
}

function Several({ selectionMode }: { selectionMode: "node" | "leaf-cascade" }) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <TreeMultiSelectField<Node> label="Staff" value={value} onChange={setValue} selectionMode={selectionMode} {...RULES} />
      <output data-testid="value">{value.join(",")}</output>
    </>
  );
}

const box = () => screen.getByRole("searchbox");
const key = (name: string) => act(() => void fireEvent.keyDown(document.activeElement!, { key: name }));
const focused = () => document.activeElement?.textContent || document.activeElement?.getAttribute("aria-label");
const value = () => screen.getByTestId("value").textContent;

function open(typed = "") {
  fireEvent.click(screen.getByRole("combobox"));
  act(() => box().focus());
  if (typed) fireEvent.change(box(), { target: { value: typed } });
}

describe("the keys of an open tree picker", () => {
  it("moves by the arrows over what can take the focus, and back to the search box", () => {
    render(<One />);
    open();
    key("ArrowDown");
    expect(focused()).toBe("HQ");
    key("ArrowDown");
    expect(focused()).toBe("Sales");
    // A closed branch opens, then its first child is next; the one with a reason is passed over.
    key("ArrowRight");
    expect(focused()).toBe("Sales");
    key("ArrowRight");
    expect(focused()).toBe("Kim Minji");
    key("ArrowDown");
    expect(focused()).toBe("Kim Sora");
    // The left arrow goes to the parent, then closes it.
    key("ArrowLeft");
    expect(focused()).toBe("Sales");
    key("ArrowLeft");
    expect(screen.queryByText("Kim Minji")).toBeNull();
    key("End");
    expect(focused()).toBe("Lab");
    key("Home");
    expect(focused()).toBe("HQ");
    key("ArrowUp");
    expect(document.activeElement).toBe(box());
  });

  it("picks with Enter in the search box the one person the text names", () => {
    render(<One />);
    open(" minji ");
    key("Enter");
    expect(value()).toBe("u1");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("goes to the first of several, and picks nothing the reader was not shown", () => {
    render(<One />);
    open("kim");
    key("Enter");
    expect(value()).toBe("");
    expect(focused()).toBe("Kim Minji");
  });

  it("goes to the first person under a folder the text names, and picks nobody who cannot be picked", () => {
    render(<One />);
    open("lab");
    key("Enter");
    expect(value()).toBe("");
    expect(focused()).toBe("Park");
    act(() => box().focus());
    fireEvent.change(box(), { target: { value: "lee" } });
    key("Enter");
    expect(value()).toBe("");
  });

  it("does nothing on Enter with nothing typed, or while an input method composes", () => {
    render(<One />);
    open();
    key("Enter");
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: "minji" } });
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    expect(value()).toBe("");
  });

  it("leaves the buttons that open a branch out of the Tab order", () => {
    render(<One />);
    open();
    const toggles = screen.getAllByRole("button", { name: /^tree\.(expand|collapse)$/ });
    expect(toggles.every((toggle) => toggle.tabIndex === -1)).toBe(true);
  });

  it.each(["node", "leaf-cascade"] as const)("takes one of several in the %s mode and keeps the list open", (selectionMode) => {
    render(<Several selectionMode={selectionMode} />);
    fireEvent.click(screen.getByRole("combobox"));
    act(() => box().focus());
    fireEvent.change(box(), { target: { value: "minji" } });
    key("Enter");
    expect(value()).toBe("u1");
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: "kim" } });
    // The organizations over the people who were found are passed over.
    key("ArrowDown");
    expect(focused()).toContain("Kim Minji");
  });
});
