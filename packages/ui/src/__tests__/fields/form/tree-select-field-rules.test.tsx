// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";
import en from "../../../locales/en.json";

import { TreeSelectField } from "../../../fields/form/tree-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
  kind: "org" | "staff";
  reason?: string;
  children?: Node[];
}

// An organization tree with its staff hung under it: organizations are folders, staff are picked.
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
          { id: "u1", name: "Kim", kind: "staff" },
          { id: "u2", name: "Lee", kind: "staff", reason: "No channel" },
        ],
      },
      { id: "ga", name: "General", kind: "org", children: [] },
    ],
  },
];

function Staff() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <TreeSelectField<Node>
        label="Host"
        value={value}
        onChange={setValue}
        treeData={TREE}
        getDisplayName={(n) => n.name}
        getIcon={(n) => <i data-testid={`icon-${n.kind}`} />}
        isBranch={(n) => n.kind === "org"}
        isSelectable={(n) => n.kind === "staff"}
        getDisabledReason={(n) => n.reason}
      />
      <output data-testid="value">{value ?? ""}</output>
    </>
  );
}

function openTree() {
  fireEvent.click(screen.getByRole("combobox"));
}

// Rendered without a provider, so a name is its key.
function expandAll() {
  for (let round = 0; round < 3; round += 1) {
    screen.queryAllByRole("button", { name: "tree.expand" }).forEach((b) => fireEvent.click(b));
  }
}

function value() {
  return screen.getByTestId("value").textContent;
}

describe("TreeSelectField · node rules", () => {
  it("draws the getter's icon in each row and in the trigger", () => {
    render(<Staff />);
    openTree();
    expandAll();
    expect(screen.getAllByTestId("icon-org").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("icon-staff").length).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Kim" }));
    expect(value()).toBe("u1");
    expect(screen.getByRole("combobox").querySelector('[data-testid="icon-staff"]')).not.toBeNull();
  });

  it("a folder that is not selectable opens instead of picking", () => {
    render(<Staff />);
    openTree();
    // HQ is the tree's only root, so it stands open; its name closes it and opens it again.
    fireEvent.click(screen.getByRole("button", { name: "HQ" }));
    expect(screen.queryByRole("button", { name: "Sales" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "HQ" }));
    fireEvent.click(screen.getByRole("button", { name: "Sales" }));
    expect(screen.getByRole("button", { name: "Kim" })).toBeDefined();
    expect(value()).toBe("");
  });

  it("an opened branch stays open when the form hands over a new array of the same tree", () => {
    function Form() {
      const [renders, setRenders] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setRenders(renders + 1)}>draw again</button>
          <TreeSelectField<Node> label="Host" value={null} onChange={() => {}} treeData={TREE.map((node) => ({ ...node }))} getDisplayName={(n) => n.name} isBranch={(n) => n.kind === "org"} isSelectable={(n) => n.kind === "staff"} />
        </>
      );
    }
    render(<Form />);
    openTree();
    fireEvent.click(screen.getByRole("button", { name: "Sales" }));
    expect(screen.getByRole("button", { name: "Kim" })).toBeDefined();
    fireEvent.click(screen.getByText("draw again"));
    expect(screen.getByRole("button", { name: "Kim" })).toBeDefined();
  });

  it("an item with a reason is disabled and says it beside its name, where a touch screen reads it too", () => {
    render(<Staff />);
    openTree();
    expandAll();
    const lee = screen.getByRole("button", { name: "Lee" });
    expect((lee as HTMLButtonElement).disabled).toBe(true);
    const row = lee.closest('[data-slot="field-tree-row"]');
    expect(row?.querySelector('[data-slot="field-tree-reason"]')?.textContent).toBe("No channel");
    // Once for the eye and once for the ear: no tooltip repeats it, and the name stays the name.
    expect(row?.getAttribute("title")).toBeNull();
    expect(lee.getAttribute("aria-description")).toBe("No channel");
    // The words are not dimmed with the row.
    expect(row?.getAttribute("data-dim")).toBe("muted");
    fireEvent.click(lee);
    expect(value()).toBe("");
  });

  it("a disabled row is not hoverable", () => {
    render(<Staff />);
    openTree();
    expandAll();
    const row = screen.getByRole("button", { name: "Lee" }).closest('[data-slot="field-tree-row"]');
    expect(row?.getAttribute("data-hoverable")).not.toBe("true");
  });

  it("a search keeps a matched folder's subtree", () => {
    render(<Staff />);
    openTree();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Sales" } });
    expect(screen.getByRole("button", { name: "Kim" })).toBeDefined();
  });

  it("a getter that gives no icon keeps the built-in folder and adds no icon slot", () => {
    function NoIcon() {
      const [v, setV] = useState<string | null>("u1");
      return <TreeSelectField<Node> label="Org" value={v} onChange={setV} treeData={TREE} getDisplayName={(n) => n.name} getIcon={() => null} />;
    }
    render(<NoIcon />);
    expect(document.querySelector('[data-slot="field-tree-icon"]')).toBeNull();
    openTree();
    expect(document.querySelector('[data-slot="field-tree-icon"]')).toBeNull();
    expect(screen.getByRole("button", { name: "HQ" }).querySelector("svg")).not.toBeNull();
  });

  it("an empty folder that only opens reads as shut, not as a dead control", async () => {
    const adapter = new I18nextAdapter({
      defaultLocale: "en",
      fallbackLocale: "en",
      locales: [{ code: "en", name: "English", englishName: "English" }],
      resources: { en: { "simplix/ui": en } },
    });
    await adapter.initialize();
    render(
      <I18nProvider adapter={adapter}>
        <Staff />
      </I18nProvider>,
    );
    openTree();
    const general = screen.getByRole("button", { name: "General" });
    const row = general.closest('[data-slot="field-tree-row"]');
    expect(general.getAttribute("aria-disabled")).toBe("true");
    expect(row?.getAttribute("data-disabled")).toBe("true");
    expect(row?.getAttribute("data-hoverable")).not.toBe("true");
    expect(row?.getAttribute("title")).toBe("No items to pick");
  });

  it("without rules a branch is picked as before", () => {
    function Plain() {
      const [v, setV] = useState<string | null>(null);
      return (
        <>
          <TreeSelectField<Node> label="Org" value={v} onChange={setV} treeData={TREE} getDisplayName={(n) => n.name} />
          <output data-testid="value">{v ?? ""}</output>
        </>
      );
    }
    render(<Plain />);
    openTree();
    fireEvent.click(screen.getByRole("button", { name: "HQ" }));
    expect(value()).toBe("hq");
  });

  it("says what a search that found nothing means where the caller names it, and the package's words otherwise", () => {
    const search = (emptyMessage?: string) => {
      render(<TreeSelectField<Node> label="Host" value={null} onChange={() => {}} treeData={TREE} getDisplayName={(n) => n.name} emptyMessage={emptyMessage} />);
      openTree();
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nobody" } });
    };
    search("Only staff who may approve can be picked.");
    expect(screen.getAllByText("Only staff who may approve can be picked.").length).toBeGreaterThan(0);
    expect(screen.queryByText("list.noResults")).toBeNull();
    cleanup();
    search();
    expect(screen.getAllByText("list.noResults").length).toBeGreaterThan(0);
  });
});
