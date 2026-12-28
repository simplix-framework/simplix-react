// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";
import { soleRootId } from "../../../fields/form/tree-node-rules";
import { TreeSelectField } from "../../../fields/form/tree-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
  children?: Node[];
}

// One company over its teams: nothing can be picked below it until it is opened.
const ONE_ROOT: Node[] = [
  {
    id: "hq",
    name: "Head office",
    children: [
      { id: "s", name: "Sales", children: [{ id: "k", name: "Kim" }] },
      { id: "g", name: "General" },
    ],
  },
];

const TWO_ROOTS: Node[] = [
  { id: "hq", name: "Head office", children: [{ id: "s", name: "Sales" }] },
  { id: "br", name: "Branch", children: [{ id: "d", name: "Desk" }] },
];

function openTree() {
  fireEvent.click(screen.getByRole("combobox"));
}

describe("soleRootId", () => {
  it("is the only root's id when that root has nodes under it", () => {
    expect(soleRootId(ONE_ROOT, "id", "children")).toBe("hq");
  });

  it("is nothing for several roots, for no root and for a lone root with nothing under it", () => {
    expect(soleRootId(TWO_ROOTS, "id", "children")).toBeUndefined();
    expect(soleRootId([], "id", "children")).toBeUndefined();
    expect(soleRootId([{ id: "hq", name: "Head office" }], "id", "children")).toBeUndefined();
  });
});

describe("a tree select field over a tree with one root", () => {
  it("opens with that root expanded, and no branch under it", () => {
    render(<TreeSelectField<Node> label="Team" value={null} onChange={vi.fn()} treeData={ONE_ROOT} />);
    openTree();
    expect(screen.getByText("Sales")).toBeTruthy();
    expect(screen.getByText("General")).toBeTruthy();
    expect(screen.queryByText("Kim")).toBeNull();
  });

  it("lets the reader close the root", () => {
    render(<TreeSelectField<Node> label="Team" value={null} onChange={vi.fn()} treeData={ONE_ROOT} />);
    openTree();
    fireEvent.click(screen.getAllByRole("button", { name: "tree.collapse" })[0]!);
    expect(screen.queryByText("Sales")).toBeNull();
  });

  it("has the root open again once a search is cleared", () => {
    render(<TreeSelectField<Node> label="Team" value={null} onChange={vi.fn()} treeData={ONE_ROOT} />);
    openTree();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Kim" } });
    expect(screen.getByText("Kim")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    expect(screen.getByText("Sales")).toBeTruthy();
    expect(screen.queryByText("Kim")).toBeNull();
  });

  it("stays closed over several roots, as before", () => {
    render(<TreeSelectField<Node> label="Team" value={null} onChange={vi.fn()} treeData={TWO_ROOTS} />);
    openTree();
    expect(screen.getByText("Head office")).toBeTruthy();
    expect(screen.getByText("Branch")).toBeTruthy();
    expect(screen.queryByText("Sales")).toBeNull();
    expect(screen.queryByText("Desk")).toBeNull();
  });
});

describe("a tree multi select field over a tree with one root", () => {
  it("opens with that root expanded, and no branch under it", () => {
    render(<TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={ONE_ROOT} />);
    openTree();
    expect(screen.getByText("Sales")).toBeTruthy();
    expect(screen.getByText("General")).toBeTruthy();
    expect(screen.queryByText("Kim")).toBeNull();
  });

  it("opens the branches above the node the reader came for as well", () => {
    render(<TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={ONE_ROOT} revealId="k" />);
    openTree();
    expect(screen.getByText("Kim")).toBeTruthy();
  });

  it("keeps the root as the reader left it when the caller hands a fresh tree array", () => {
    const view = render(<TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={[...ONE_ROOT]} />);
    openTree();
    fireEvent.click(screen.getAllByRole("button", { name: "tree.collapse" })[0]!);
    expect(screen.queryByText("Sales")).toBeNull();
    view.rerender(<TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={[...ONE_ROOT]} />);
    expect(screen.queryByText("Sales")).toBeNull();
  });

  it("stays closed over several roots, as before", () => {
    render(<TreeMultiSelectField<Node> label="Teams" value={[]} onChange={vi.fn()} treeData={TWO_ROOTS} />);
    openTree();
    expect(screen.getByText("Head office")).toBeTruthy();
    expect(screen.getByText("Branch")).toBeTruthy();
    expect(screen.queryByText("Sales")).toBeNull();
    expect(screen.queryByText("Desk")).toBeNull();
  });
});
