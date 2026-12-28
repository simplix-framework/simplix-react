// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const stored = (id: string) => ({ attachmentId: id, originalName: `${id}.txt`, mimeType: "text/plain" }) as AttachmentRecord;

function setup(deleteOnSave: boolean) {
  const onHeldRemovalsChange = vi.fn();
  const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn().mockResolvedValue(undefined) } as unknown as FileFieldApi;
  const view = render(<FileField label="Attachment" value={[]} initialAttachments={[stored("a")]} onChange={vi.fn()} api={api} config={{ maxAttachments: 1, deleteOnSave }} onHeldRemovalsChange={onHeldRemovalsChange} />);
  const press = async (name: RegExp) => {
    await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
  };
  return { ...view, onHeldRemovalsChange, press };
}

describe("FileField onHeldRemovalsChange", () => {
  it("reports a stored file taken out until the save, and none once it was put back", async () => {
    const { onHeldRemovalsChange, press } = setup(true);
    expect(onHeldRemovalsChange).not.toHaveBeenCalled();
    await press(/file\.(delete|remove)|delete|remove/i);
    expect(onHeldRemovalsChange.mock.calls).toEqual([[1]]);
    await press(/restore|undo|putBack/i);
    expect(onHeldRemovalsChange.mock.calls).toEqual([[1], [0]]);
  });

  it("releases the form when the field goes away over one", async () => {
    const { onHeldRemovalsChange, press, unmount } = setup(true);
    await press(/file\.(delete|remove)|delete|remove/i);
    unmount();
    expect(onHeldRemovalsChange.mock.calls).toEqual([[1], [0]]);
  });
});
