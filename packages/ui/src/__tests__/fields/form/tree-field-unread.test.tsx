// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TreeMultiSelectField, type TreeMultiSelectFieldProps } from "../../../fields/form/tree-multi-select-field";
import { TreeSelectField, type TreeSelectFieldProps } from "../../../fields/form/tree-select-field";

afterEach(cleanup);

interface Node {
  id: string;
  name: string;
}

const KIM: Node = { id: "u1", name: "Kim" };
const ID = "0190c3a2-1f";

// Rendered without a provider, so a sentence is its key.
const single = (props: Partial<TreeSelectFieldProps<Node>>) => render(<TreeSelectField<Node> label="Host" value={null} onChange={() => {}} treeData={[]} {...props} />);
const several = (props: Partial<TreeMultiSelectFieldProps<Node>>) => render(<TreeMultiSelectField<Node> label="Recipients" value={[]} onChange={() => {}} treeData={[]} {...props} />);

const FIELDS = [
  ["TreeSelectField", (props: { unread?: "denied" | "failed"; onRetry?: () => void; isLoading?: boolean; treeData?: Node[] }, stored?: string) => single({ ...props, value: stored ?? null })],
  ["TreeMultiSelectField", (props: { unread?: "denied" | "failed"; onRetry?: () => void; isLoading?: boolean; treeData?: Node[] }, stored?: string) => several({ ...props, value: stored ? [stored] : [] })],
] as const;

describe.each(FIELDS)("%s over nodes that were not read", (_name, draw) => {
  const open = () => fireEvent.click(screen.getByRole("combobox"));

  it("says so in the open list where it would say that nothing was found, and reads again", () => {
    const onRetry = vi.fn();
    draw({ unread: "failed", onRetry });
    open();
    expect(screen.queryByText("list.noResults")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("field.optionsFailed");
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("keeps the nodes that stand over the sentence, and a search that finds none of them claims nothing", () => {
    draw({ unread: "failed", treeData: [KIM] });
    open();
    expect(screen.getByRole("button", { name: "Kim" })).toBeDefined();
    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.queryByRole("button", { name: "common.retry" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "park" } });
    expect(screen.queryByText("list.noResults")).toBeNull();
    expect(screen.getByRole("alert")).toBeDefined();
  });

  it("says that it is reading while it reads, and no failure of the read before", () => {
    draw({ unread: "failed", isLoading: true });
    open();
    expect(screen.getByText("common.loading")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens nothing for an account that may not read the list, and says so under the field", () => {
    draw({ unread: "denied" });
    expect((screen.getByRole("combobox") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("field.optionsDenied")).toBeDefined();
  });

  it("never tells a stored value it cannot name by its id, until the list was read without it", () => {
    const { container, unmount } = draw({ unread: "failed" }, ID);
    expect(container.textContent).not.toContain(ID);
    expect(container.textContent).toContain("field.optionsFailed");
    expect(container.textContent).not.toContain("field.selectOption");
    unmount();
    const reading = draw({ isLoading: true }, ID);
    expect(reading.container.textContent).toContain("common.loading");
    expect(reading.container.textContent).not.toContain(ID);
    reading.unmount();
    expect(draw({ treeData: [KIM] }, ID).container.textContent).toContain(ID);
  });

  it("says that nothing was found only for a list that was read", () => {
    draw({});
    open();
    expect(screen.getByText("list.noResults")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("TreeMultiSelectField over nodes that were read in part", () => {
  it("keeps the chips it can name beside one sentence for the rest", () => {
    several({ unread: "failed", treeData: [KIM], value: ["u1", ID, "u9"] });
    expect(screen.getAllByTestId("tree-chip").map((chip) => chip.textContent)).toEqual(["Kim"]);
    expect(screen.getAllByText("field.optionsFailed")).toHaveLength(1);
  });
});
