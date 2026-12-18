// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

function setup(upload: FileFieldApi["upload"]) {
  const onUploadingChange = vi.fn();
  const api = { upload, list: vi.fn(), delete: vi.fn() } as FileFieldApi;
  const view = render(<FileField label="Attachment" value={[]} onChange={vi.fn()} api={api} onUploadingChange={onUploadingChange} />);
  const pick = async () => {
    const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(["x"], "a.txt", { type: "text/plain" })] } });
    });
  };
  return { ...view, onUploadingChange, pick };
}

describe("FileField onUploadingChange", () => {
  it("reports true while an upload is on its way and false once it finished", async () => {
    let finish: (record: AttachmentRecord) => void = () => undefined;
    const { onUploadingChange, pick } = setup(() => new Promise<AttachmentRecord>((resolve) => { finish = resolve; }));
    await pick();
    expect(onUploadingChange).toHaveBeenLastCalledWith(true);
    await act(async () => finish({ attachmentId: "a1", originalName: "a.txt" } as AttachmentRecord));
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);
  });

  it("reports false when the field goes away during an upload, so a held form is released", async () => {
    const { onUploadingChange, pick, unmount } = setup(() => new Promise<AttachmentRecord>(() => undefined));
    await pick();
    onUploadingChange.mockClear();
    unmount();
    expect(onUploadingChange).toHaveBeenCalledWith(false);
  });

  it("reports nothing for a field that never uploaded", () => {
    const { onUploadingChange, unmount } = setup(vi.fn());
    unmount();
    expect(onUploadingChange).not.toHaveBeenCalledWith(true);
    expect(onUploadingChange).not.toHaveBeenCalledWith(false);
  });
});
