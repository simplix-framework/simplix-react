// @vitest-environment jsdom
/** A change of order from the keyboard is spoken in the reader's words, by the member's name, in every list that has one. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", async (original) => ({
  ...(await original<object>()),
  useTranslation: () => ({ t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key), locale: "en", exists: () => true }),
}));

import { CrudList } from "../../crud/list/crud-list";
import { TreeReorderDialog } from "../../crud/tree/tree-reorder-dialog";
import { FileSection } from "../../fields/file-attachment/components/file-section";
import { ThumbStrip } from "../../fields/image-attachment/components/thumb-strip";

interface Position {
  readonly positionId: string;
  readonly positionName: string;
  readonly code: string;
}

const positions: Position[] = [
  { positionId: "01a2-key", positionName: "Manager", code: "P1" },
  { positionId: "01b3-key", positionName: "Engineer", code: "P2" },
];
const files = ["contract.pdf", "plan.pdf"].map((originalName, at) => ({ localId: `file-key-${at}`, status: "completed" as const, attachment: { attachmentId: `a${at}`, originalName, fileSize: 10 } })) as never[];
const noop = () => undefined;

/** What the live region of the drag says now, which is all a screen reader is told of a move. */
const spoken = (): string => document.querySelector("[id^='DndLiveRegion']")?.textContent ?? "";
const instructions = (): string => document.querySelector("[id^='DndDescribedBy']")?.textContent ?? "";
/** Presses a key on an element and lets the sensor take its listeners, which it does a turn later. */
const press = async (at: Element, code: string): Promise<void> => {
  await act(async () => {
    fireEvent.keyDown(at, { code, key: code === "Space" ? " " : code });
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom lays nothing out, so every member would stand at one place and the first of them be the nearest.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const top = [...document.querySelectorAll("*")].indexOf(this) * 40;
    return { x: 0, y: top, left: 0, top, right: 100, bottom: top + 40, width: 100, height: 40 } as DOMRect;
  });
});
afterEach(cleanup);
afterAll(() => vi.restoreAllMocks());

describe("an order changed from the keyboard", () => {
  const list = (rowName?: (row: Position) => string) =>
    render(
      <CrudList>
        <CrudList.Table<Position> data={positions} rowId={(row) => row.positionId} rowName={rowName} sort={{ field: "code", direction: "asc" }} reorder={{ orderField: "code", idField: "positionId", onReorder: noop }}>
          <CrudList.Column<Position> field="code" header="Code" />
          <CrudList.Column<Position> field="positionName" header="Name" hideable={false} />
        </CrudList.Table>
      </CrudList>,
    );

  it("names each handle and each move of a list by the column that names the row", async () => {
    list();
    const handle = screen.getByRole("button", { name: 'tree.reorderItem {"name":"Engineer"}' });
    expect(handle.getAttribute("aria-roledescription")).toBeNull();
    expect(instructions()).toBe("tree.reorderInstructions");
    await press(handle, "Space");
    expect(spoken()).toBe('tree.reorderPicked {"name":"Engineer","position":2,"total":2}');
    await press(handle, "Escape");
    expect(spoken()).toBe('tree.reorderCancelled {"name":"Engineer"}');
  });

  it("takes the screen's own name of a row before the column's", () => {
    list((row) => `${row.positionName} (${row.code})`);
    expect(screen.getByRole("button", { name: 'tree.reorderItem {"name":"Manager (P1)"}' })).toBeTruthy();
  });

  it("names a file by its file name, and moves it from the keyboard", async () => {
    render(<FileSection type="file" descriptionLanguage="en" items={files} onReorder={noop} onDelete={noop} onEdit={noop} onRetry={noop} onCancel={noop} />);
    await press(screen.getByRole("button", { name: 'tree.reorderItem {"name":"plan.pdf"}' }), "Space");
    expect(spoken()).toBe('tree.reorderPicked {"name":"plan.pdf","position":2,"total":2}');
  });

  it("picks a thumbnail up with Space alone, since Enter shows it", async () => {
    const onActivate = vi.fn();
    render(<ThumbStrip items={[{ localId: "k1", name: "lobby.png", state: "complete" }, { localId: "k2", name: "gate.png", state: "complete" }]} onActivate={onActivate} onReorder={noop} />);
    const thumb = screen.getByRole("button", { name: "gate.png" });
    expect(instructions()).toBe("file.thumb.reorderInstructions");
    await press(thumb, "Enter");
    expect(spoken()).toBe("");
    await press(thumb, "Space");
    expect(spoken()).toBe('tree.reorderPicked {"name":"gate.png","position":2,"total":2}');
  });

  it("ends the move alone on Escape, and closes the dialog on the next one", async () => {
    const onOpenChange = vi.fn();
    render(<TreeReorderDialog open onOpenChange={onOpenChange} parentId={null} siblings={positions} config={{ orderField: "code", idField: "positionId", onReorder: noop }} getDisplayName={(row) => row.positionName} />);
    const grip = screen.getByRole("button", { name: 'tree.reorderItem {"name":"Manager"}' });
    await press(grip, "Space");
    await press(grip, "Escape");
    expect(spoken()).toBe('tree.reorderCancelled {"name":"Manager"}');
    expect(onOpenChange).not.toHaveBeenCalled();
    await press(grip, "Escape");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
