// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

let alive: Map<string, Blob>;

beforeEach(() => {
  alive = new Map();
  let made = 0;
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      const url = `blob:${(made += 1)}`;
      alive.set(url, blob);
      return url;
    },
    revokeObjectURL: (url: string) => void alive.delete(url),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const fetchBlobUrl = vi.fn();
const recordOf = (file: File) => ({ attachmentId: "new", originalName: file.name, mimeType: file.type, fileSize: file.size }) as AttachmentRecord;

function setup(upload: FileFieldApi["upload"] = async (file) => recordOf(file), initial: AttachmentRecord[] = []) {
  fetchBlobUrl.mockClear();
  const api = { upload, list: vi.fn(), delete: vi.fn(), fetchBlobUrl } as unknown as FileFieldApi;
  const view = render(<FileField label="Video" value={[]} initialAttachments={initial} onChange={vi.fn()} api={api} config={{ maxAttachments: 1, deleteOnSave: true }} />);
  return {
    ...view,
    pick: async (name: string, type: string) => {
      const file = new File(["x"], name, { type });
      await act(async () => { fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files: [file] } }); });
      return file;
    },
  };
}

const actions = () => screen.queryAllByRole("button").map((one) => one.getAttribute("aria-label")).filter((name) => name?.startsWith("file.action."));
const press = (name: string) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
const dialog = () => screen.queryByRole("dialog");

describe("a file picked in a file field and not saved yet", () => {
  it.each([
    ["manual.pdf", "application/pdf", "iframe"],
    ["course.mp4", "video/mp4", "video"],
  ])("is shown from the reader's own copy (%s)", async (name, type, element) => {
    const { pick } = setup();
    const file = await pick(name, type);
    expect(actions()).toEqual(["file.action.preview", "file.action.edit", "file.action.delete"]);
    await press("file.action.preview");
    expect(dialog()?.textContent).toContain(name);
    expect(alive.get(dialog()?.querySelector(element)?.getAttribute("src") ?? "")).toBe(file);
    expect(fetchBlobUrl).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("file.viewer.close"));
    expect(dialog()).toBeNull();
    expect(alive.size).toBe(0);
  });

  it("releases the copy when the form closes over the viewer", async () => {
    const { pick, unmount } = setup();
    await pick("manual.pdf", "application/pdf");
    await press("file.action.preview");
    expect(alive.size).toBe(1);
    unmount();
    expect(alive.size).toBe(0);
  });

  it("is shown while it is still being sent, and stays on screen once it has arrived", async () => {
    let arrive: (record: AttachmentRecord) => void = () => undefined;
    const { pick } = setup(() => new Promise<AttachmentRecord>((resolve) => { arrive = resolve; }));
    const file = await pick("course.mp4", "video/mp4");
    expect(actions()).toEqual(["file.action.preview", "file.action.cancel"]);
    await press("file.action.preview");
    const player = dialog()?.querySelector("video");
    await act(async () => { arrive(recordOf(file)); });
    expect(dialog()?.querySelector("video")).toBe(player);
  });

  // A refused save puts the focus on the first button of a failed row.
  it("stands after the way to send the file again while it could not be uploaded", async () => {
    const { pick } = setup(async () => Promise.reject(new Error("offline")));
    await pick("manual.pdf", "application/pdf");
    expect(actions()).toEqual(["file.action.retry", "file.action.preview", "file.action.delete"]);
  });

  it("says that a video this browser cannot play is not shown", async () => {
    const { pick } = setup();
    await pick("course.mov", "video/quicktime");
    await press("file.action.preview");
    fireEvent.error(dialog()!.querySelector("video")!);
    expect(dialog()?.querySelector("video")).toBeNull();
    expect(dialog()?.textContent).toContain("file.viewer.notShown");
  });

  it("offers the download alone for a type no browser shows, and for the file a record already stores", async () => {
    const { pick, unmount } = setup();
    await pick("sheet.xlsx", "application/vnd.ms-excel");
    expect(actions()).toEqual(["file.action.download", "file.action.edit", "file.action.delete"]);
    unmount();
    setup(undefined, [{ attachmentId: "a", originalName: "a.pdf", mimeType: "application/pdf" } as AttachmentRecord]);
    expect(actions()).toEqual(["file.action.download", "file.action.edit", "file.action.delete"]);
  });
});
