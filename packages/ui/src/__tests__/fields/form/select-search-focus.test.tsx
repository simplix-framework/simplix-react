// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../../fields/form/tree-select-field";

interface Node {
  id: string;
  name: string;
  children: Node[];
}

const TREE: Node[] = [{ id: "b1", name: "본관", children: [{ id: "f1", name: "1층", children: [] }] }];

function pointer(coarse: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: coarse && query.includes("coarse"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function open() {
  act(() => {
    fireEvent.click(screen.getByRole("combobox"));
  });
}

function searchBox(): HTMLElement | null {
  return document.querySelector('input[type="search"]');
}

beforeEach(() => pointer(false));
afterEach(cleanup);

describe("a searchable tree select", () => {
  it("focuses search on open in the multi select", () => {
    render(<TreeMultiSelectField<Node> label="장소" value={[]} onChange={() => {}} treeData={TREE} getDisplayName={(n) => n.name} />);
    open();
    expect(document.activeElement).toBe(searchBox());
  });

  it("focuses search on open in the single select", () => {
    render(<TreeSelectField<Node> label="상위 조직" value={null} onChange={() => {}} treeData={TREE} getDisplayName={(n) => n.name} />);
    open();
    expect(document.activeElement).toBe(searchBox());
  });

  it("takes typed letters into the search once open", () => {
    render(<TreeMultiSelectField<Node> label="장소" value={[]} onChange={() => {}} treeData={TREE} getDisplayName={(n) => n.name} />);
    open();
    const box = searchBox() as HTMLInputElement;
    fireEvent.change(document.activeElement as HTMLInputElement, { target: { value: "본" } });
    expect(box.value).toBe("본");
  });

  it("does not focus search on coarse pointer, so no screen keyboard covers the list", () => {
    pointer(true);
    render(<TreeMultiSelectField<Node> label="장소" value={[]} onChange={() => {}} treeData={TREE} getDisplayName={(n) => n.name} />);
    open();
    expect(document.activeElement).not.toBe(searchBox());
  });
});
