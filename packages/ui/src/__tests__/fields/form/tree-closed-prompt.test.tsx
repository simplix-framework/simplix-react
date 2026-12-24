// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({ t: (key: string) => key, locale: "en" as const, exists: () => true }),
}));

import { ComboboxField } from "../../../fields/form/combobox-field";
import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";
import { TreeSelectField } from "../../../fields/form/tree-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
  children?: Node[];
}

const TEAMS: Node[] = [
  { id: "hq", name: "Head office", children: [{ id: "s", name: "Sales" }] },
  { id: "br", name: "Branch", children: [{ id: "d", name: "Desk" }] },
];

const closedTree = (container: HTMLElement) => container.querySelector('[data-slot="field-tree-value"]')?.textContent;
const closedTreeMulti = (container: HTMLElement) => container.querySelector('[data-slot="field-tree-placeholder"]')?.textContent;

describe("a closed tree field with nothing picked", () => {
  it("asks to pick, in the words a closed combobox asks with", () => {
    const combobox = render(<ComboboxField label="One" value={null} onChange={vi.fn()} options={[]} />);
    const asked = combobox.container.querySelector('[data-slot="field-combobox-label"]')?.textContent;
    expect(asked).toBe("field.selectOption");
    cleanup();

    const tree = render(<TreeSelectField label="Team" value={null} onChange={vi.fn()} treeData={TEAMS} getDisplayName={(node) => node.name} />);
    expect(closedTree(tree.container)).toBe(asked);
    cleanup();

    const several = render(<TreeMultiSelectField label="Teams" value={[]} onChange={vi.fn()} treeData={TEAMS} getDisplayName={(node) => node.name} />);
    expect(closedTreeMulti(several.container)).toBe(asked);
  });

  it("keeps the search prompt for the search box of the open tree", () => {
    render(<TreeSelectField label="Team" value={null} onChange={vi.fn()} treeData={TEAMS} getDisplayName={(node) => node.name} />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByPlaceholderText("tree.searchPlaceholder")).toBeTruthy();
  });

  it("reads the field's own prompt when one is given", () => {
    const tree = render(<TreeSelectField label="Team" value={null} onChange={vi.fn()} treeData={TEAMS} getDisplayName={(node) => node.name} placeholder="Pick a team" />);
    expect(closedTree(tree.container)).toBe("Pick a team");
    cleanup();
    const several = render(<TreeMultiSelectField label="Teams" value={[]} onChange={vi.fn()} treeData={TEAMS} getDisplayName={(node) => node.name} placeholder="Pick teams" />);
    expect(closedTreeMulti(several.container)).toBe("Pick teams");
  });
});
