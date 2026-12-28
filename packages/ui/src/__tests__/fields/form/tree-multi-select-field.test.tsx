// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";
import type { ReactNode } from "react";
import en from "../../../locales/en.json";

import { TreeMultiSelectField } from "../../../fields/form/tree-multi-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
  children?: Node[];
}

const TREE: Node[] = [
  {
    id: "b1",
    name: "본관",
    children: [
      { id: "f1", name: "지하 1층" },
      { id: "f2", name: "1층" },
      { id: "f3", name: "2층" },
    ],
  },
  { id: "b2", name: "별관", children: [{ id: "f4", name: "1층" }] },
];

function Cascade({ initial = [] as string[], maxCount }: { initial?: string[]; maxCount?: number }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <>
      <TreeMultiSelectField<Node>
        label="층"
        value={value}
        onChange={setValue}
        treeData={TREE}
        selectionMode="leaf-cascade"
        maxCount={maxCount}
        getDisplayName={(n) => n.name}
        getChipLabel={(n) => (n.children ? n.name : `본관 ${n.name}`)}
      />
      <output data-testid="value">{value.join(",")}</output>
    </>
  );
}

function NodeMode() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <TreeMultiSelectField<Node>
        label="조직"
        value={value}
        onChange={setValue}
        treeData={TREE}
        getDisplayName={(n) => n.name}
      />
      <output data-testid="value">{value.join(",")}</output>
    </>
  );
}

/** Opens the popover from the field's chevron trigger. */
function openTree() {
  fireEvent.click(screen.getByRole("combobox"));
}

/** Expands every collapsed branch so its leaves render. Rendered without a provider, so a name is its key. */
function expandAll() {
  screen.getAllByRole("button", { name: "tree.expand" }).forEach((b) => fireEvent.click(b));
}

function value() {
  return screen.getByTestId("value").textContent;
}

describe("TreeMultiSelectField · leaf-cascade", () => {
  it("checking a branch selects every leaf beneath it and never the branch id", () => {
    render(<Cascade />);
    openTree();
    fireEvent.click(screen.getByRole("checkbox", { name: "본관" }));
    expect(value()).toBe("f1,f2,f3");
  });

  it("unchecking a branch clears only its own leaves", () => {
    render(<Cascade initial={["f1", "f2", "f3", "f4"]} />);
    openTree();
    fireEvent.click(screen.getByRole("checkbox", { name: "본관" }));
    expect(value()).toBe("f4");
  });

  it("a partly selected branch renders indeterminate", () => {
    render(<Cascade initial={["f2"]} />);
    openTree();
    expect(screen.getByRole("checkbox", { name: "본관" }).getAttribute("data-state"))
      .toBe("indeterminate");
  });

  it("a fully selected branch renders checked", () => {
    render(<Cascade initial={["f1", "f2", "f3"]} />);
    openTree();
    expect(screen.getByRole("checkbox", { name: "본관" }).getAttribute("data-state"))
      .toBe("checked");
  });

  it("a leaf toggles on its own", () => {
    render(<Cascade initial={["f2"]} />);
    openTree();
    expandAll();
    fireEvent.click(screen.getByRole("checkbox", { name: "2층" }));
    expect(value()).toBe("f2,f3");
  });

  it("a fully selected branch collapses to one chip whose remove clears all its leaves", () => {
    render(<Cascade initial={["f1", "f2", "f3"]} />);
    const chips = screen.getAllByTestId("tree-chip");
    expect(chips).toHaveLength(1);
    expect(chips[0].textContent).toContain("본관");
    fireEvent.click(within(chips[0]).getByRole("button"));
    expect(value()).toBe("");
  });

  it("a partly selected branch renders one chip per selected leaf", () => {
    render(<Cascade initial={["f2"]} />);
    const chips = screen.getAllByTestId("tree-chip");
    expect(chips).toHaveLength(1);
    expect(chips[0].textContent).toContain("본관 1층");
  });

  it("a branch that would overrun maxCount applies none of its leaves", () => {
    render(<Cascade maxCount={2} />);
    openTree();
    fireEvent.click(screen.getByRole("checkbox", { name: "본관" }));
    expect(value()).toBe("");
  });
});

describe("TreeMultiSelectField · node (default)", () => {
  it("selects the node itself, branch included", () => {
    render(<NodeMode />);
    openTree();
    fireEvent.click(screen.getByText("본관"));
    expect(value()).toBe("b1");
  });

  it("renders no checkbox", () => {
    render(<NodeMode />);
    openTree();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("names a chosen node by its chip label, and its row by its display name", () => {
    render(
      <TreeMultiSelectField<Node>
        label="공간"
        value={["f2"]}
        onChange={() => {}}
        treeData={TREE}
        getDisplayName={(n) => n.name}
        getChipLabel={(n) => (n.children ? n.name : `본관 · ${n.name}`)}
      />,
    );
    // The value stands alone outside the tree, so it carries the building its row leans on.
    expect(screen.getByText("본관 · 1층")).toBeTruthy();
  });

  it("opens the branches above the node the reader came for, and no other", () => {
    render(
      <TreeMultiSelectField<Node>
        label="공간"
        value={[]}
        onChange={() => {}}
        treeData={TREE}
        getDisplayName={(n) => n.name}
        revealId="f3"
      />,
    );
    openTree();
    // 본관 holds f3, so its floors are drawn; 별관 stays closed, so only one 「1층」 is on the screen.
    expect(screen.getByText("2층")).toBeTruthy();
    expect(screen.getAllByText("1층")).toHaveLength(1);
  });

  it("keeps a branch the reader opened when the caller hands a fresh tree array", () => {
    function Fresh() {
      const [, again] = useState(0);
      return (
        <>
          <TreeMultiSelectField<Node> label="공간" value={[]} onChange={() => {}} treeData={[...TREE]} getDisplayName={(n) => n.name} />
          <button type="button" onClick={() => again((n) => n + 1)}>
            again
          </button>
        </>
      );
    }
    render(<Fresh />);
    openTree();
    fireEvent.click(screen.getAllByRole("button", { name: "tree.expand" })[0]!);
    expect(screen.getByText("2층")).toBeTruthy();
    fireEvent.click(screen.getByText("again"));
    expect(screen.getByText("2층")).toBeTruthy();
  });
});

interface Kind {
  id: string;
  name: string;
  kind: "org" | "staff";
  reason?: string;
  children?: Kind[];
}

// Organizations are folders, staff are the items; Lee cannot be notified and General has nobody.
const STAFF_TREE: Kind[] = [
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
      {
        id: "sec",
        name: "Security",
        kind: "org",
        children: [
          { id: "u3", name: "Park", kind: "staff" },
          { id: "u4", name: "Choi", kind: "staff" },
          { id: "u5", name: "Jung", kind: "staff" },
        ],
      },
    ],
  },
];

function Staff({ initial = [] as string[], maxCount, foldersPick = true }: { initial?: string[]; maxCount?: number; foldersPick?: boolean }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <>
      <TreeMultiSelectField<Kind>
        label="Recipients"
        value={value}
        onChange={setValue}
        treeData={STAFF_TREE}
        selectionMode="leaf-cascade"
        maxCount={maxCount}
        getDisplayName={(n) => n.name}
        getChipLabel={(n, count) => (count === undefined ? n.name : `${n.name} ${count}명`)}
        isBranch={(n) => n.kind === "org"}
        isSelectable={(n) => foldersPick || n.kind === "staff"}
        getDisabledReason={(n) => n.reason}
      />
      <output data-testid="value">{value.join(",")}</output>
    </>
  );
}

function rowOf(control: HTMLElement) {
  return control.closest('[data-slot="field-tree-row"]') as HTMLElement;
}

function expandEvery() {
  for (let round = 0; round < 3; round += 1) {
    screen.queryAllByRole("button", { name: "Expand" }).forEach((b) => fireEvent.click(b));
  }
}

// The tooltips and the status line's name are the package's English words.
let adapter: I18nextAdapter;
beforeAll(async () => {
  adapter = new I18nextAdapter({
    defaultLocale: "en",
    fallbackLocale: "en",
    locales: [{ code: "en", name: "English", englishName: "English" }],
    resources: { en: { "simplix/ui": en } },
  });
  await adapter.initialize();
});

function renderEn(node: ReactNode) {
  return render(<I18nProvider adapter={adapter}>{node}</I18nProvider>);
}

describe("TreeMultiSelectField · node rules", () => {
  it("a folder picks only its pickable items", () => {
    renderEn(<Staff />);
    openTree();
    expandEvery();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sales" }));
    expect(value()).toBe("u1");
    expect(screen.getByRole("checkbox", { name: "Sales" }).getAttribute("data-state")).toBe("checked");
  });

  it("an item with a reason is disabled and says it beside its name, where a touch screen reads it too", () => {
    renderEn(<Staff />);
    openTree();
    expandEvery();
    const lee = screen.getByRole("checkbox", { name: "Lee" }) as HTMLButtonElement;
    expect(lee.disabled).toBe(true);
    expect(rowOf(lee).querySelector('[data-slot="field-tree-reason"]')?.textContent).toBe("No channel");
    expect(rowOf(lee).getAttribute("title")).toBeNull();
    expect(lee.getAttribute("aria-description")).toBe("No channel");
  });

  it("an empty folder is disabled without row text", () => {
    renderEn(<Staff />);
    openTree();
    expandEvery();
    const general = screen.getByRole("checkbox", { name: "General" }) as HTMLButtonElement;
    expect(general.disabled).toBe(true);
    expect(rowOf(general).getAttribute("title")).toBe("No items to pick");
    expect(screen.queryByText("No items to pick")).toBeNull();
  });

  it("a cascade over maxCount is refused with a tooltip", () => {
    renderEn(<Staff initial={["u1"]} maxCount={3} />);
    openTree();
    expandEvery();
    const security = screen.getByRole("checkbox", { name: "Security" }) as HTMLButtonElement;
    expect(security.disabled).toBe(true);
    expect(rowOf(security).getAttribute("title")).toBe("Picking this makes 4, more than 3");
    expect(screen.queryByText("Picking this makes 4, more than 3")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sales" }));
    expect(value()).toBe("");
  });

  it("a disabled row is not hoverable", () => {
    renderEn(<Staff initial={["u1"]} maxCount={3} />);
    openTree();
    expandEvery();
    expect(rowOf(screen.getByRole("checkbox", { name: "Security" })).getAttribute("data-hoverable")).not.toBe("true");
  });

  it("the status line counts the picks against the cap", () => {
    renderEn(<Staff initial={["u1"]} maxCount={3} />);
    openTree();
    // The test's own <output> is a status too, so the line is found by its slot.
    const line = document.querySelector('[data-slot="field-tree-limit"]');
    expect(line?.getAttribute("role")).toBe("status");
    expect(line?.textContent).toBe("1 / 3");
    expect(line?.getAttribute("aria-label")).toBe("1 picked of up to 3");
  });

  it("no status line without maxCount", () => {
    renderEn(<Staff initial={["u1"]} />);
    openTree();
    expect(document.querySelector('[data-slot="field-tree-limit"]')).toBeNull();
  });

  it("a folder that is not selectable has no checkbox and opens on click", () => {
    renderEn(<Staff foldersPick={false} />);
    openTree();
    expect(screen.queryByRole("checkbox", { name: "HQ" })).toBeNull();
    // HQ is the tree's only root, so it stands open; its name closes it and opens it again.
    fireEvent.click(screen.getByRole("button", { name: "HQ" }));
    expect(screen.queryByRole("button", { name: "Sales" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "HQ" }));
    fireEvent.click(screen.getByRole("button", { name: "Sales" }));
    expect(screen.getByRole("checkbox", { name: "Kim" })).toBeDefined();
    expect(value()).toBe("");
  });

  it("an empty folder that only opens reads as shut, not as a dead control", () => {
    renderEn(<Staff foldersPick={false} />);
    openTree();
    expandEvery();
    const general = screen.getByRole("button", { name: "General" });
    const row = rowOf(general);
    expect(general.getAttribute("aria-disabled")).toBe("true");
    expect(row.getAttribute("data-disabled")).toBe("true");
    expect(row.getAttribute("data-hoverable")).not.toBe("true");
    expect(row.getAttribute("title")).toBe("No items to pick");
  });

  it("an item at the cap is disabled with a tooltip", () => {
    renderEn(<Staff initial={["u1"]} maxCount={1} />);
    openTree();
    expandEvery();
    const park = screen.getByRole("checkbox", { name: "Park" }) as HTMLButtonElement;
    expect(park.disabled).toBe(true);
    expect(rowOf(park).getAttribute("title")).toBe("All 1 picked");
    expect(screen.queryByText("All 1 picked")).toBeNull();
  });

  it("a collapsed folder chip gets its count", () => {
    renderEn(<Staff initial={["u1"]} />);
    const chips = screen.getAllByTestId("tree-chip");
    expect(chips).toHaveLength(1);
    expect(chips[0].textContent).toContain("Sales 1명");
  });

  it("an empty reason shuts an item without row text", () => {
    function Shut() {
      const [v, setV] = useState<string[]>([]);
      return (
        <TreeMultiSelectField<Kind>
          label="Recipients"
          value={v}
          onChange={setV}
          treeData={STAFF_TREE}
          selectionMode="leaf-cascade"
          getDisplayName={(n) => n.name}
          isBranch={(n) => n.kind === "org"}
          getDisabledReason={(n) => (n.id === "u3" ? "" : undefined)}
        />
      );
    }
    renderEn(<Shut />);
    openTree();
    expandEvery();
    const park = screen.getByRole("checkbox", { name: "Park" }) as HTMLButtonElement;
    expect(park.disabled).toBe(true);
    expect(rowOf(park).getAttribute("title")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Security" }));
    expect(screen.getByRole("checkbox", { name: "Security" }).getAttribute("data-state")).toBe("checked");
  });

  it("a getter that gives no icon keeps the built-in folder and adds no icon slot", () => {
    function NoIcon() {
      const [v, setV] = useState<string[]>(["u1"]);
      return (
        <TreeMultiSelectField<Kind>
          label="Recipients"
          value={v}
          onChange={setV}
          treeData={STAFF_TREE}
          getDisplayName={(n) => n.name}
          getIcon={() => undefined}
        />
      );
    }
    renderEn(<NoIcon />);
    expect(document.querySelector('[data-slot="field-tree-icon"]')).toBeNull();
    openTree();
    expect(document.querySelector('[data-slot="field-tree-icon"]')).toBeNull();
    expect(rowOf(screen.getByRole("button", { name: "HQ" })).querySelector("svg path")).not.toBeNull();
  });

  it("a cascade checkbox carries its row's reason for assistive technology", () => {
    renderEn(<Staff />);
    openTree();
    expandEvery();
    expect(screen.getByRole("checkbox", { name: "Lee" }).getAttribute("aria-description")).toBe("No channel");
  });

  it("a stored id the rules reject keeps a removable chip", () => {
    renderEn(<Staff initial={["s1"]} foldersPick={false} />);
    const chips = screen.getAllByTestId("tree-chip");
    expect(chips).toHaveLength(1);
    expect(chips[0].textContent).toContain("Sales");
    fireEvent.click(within(chips[0]).getByRole("button"));
    expect(value()).toBe("");
  });
});
