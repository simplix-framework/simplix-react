// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ImageField } from "../../fields/form/image-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const stored = {
  attachmentId: "img-1",
  originalName: "logo.png",
  mimeType: "image/png",
  fileSize: 10,
  url: "/files/img-1",
} as AttachmentRecord;

function setup(deleteOnSave: boolean, maxCount: number) {
  const onChange = vi.fn();
  const api = { upload: vi.fn(), list: vi.fn(), delete: vi.fn().mockResolvedValue(undefined) } as FileFieldApi;
  render(
    <ImageField
      label="Logo"
      value={[stored]}
      initialAttachments={[stored]}
      onChange={onChange}
      api={api}
      maxCount={maxCount}
      config={{ deleteOnSave }}
    />,
  );
  const deleteButton = () => screen.getAllByRole("button", { name: /delete/i })[0];
  return { api, onChange, deleteButton };
}

describe("ImageField deleteOnSave", () => {
  it.each([1, 3])(
    "drops a stored image from the value without a confirmation or a delete request (maxCount %i)",
    async (maxCount) => {
      const { api, onChange, deleteButton } = setup(true, maxCount);

      await act(async () => {
        fireEvent.click(deleteButton());
      });

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(api.delete).not.toHaveBeenCalled();
      expect(onChange).toHaveBeenLastCalledWith([]);
    },
  );

  it("still asks before deleting a stored image when the field deletes at once", async () => {
    const { api, onChange, deleteButton } = setup(false, 1);

    await act(async () => {
      fireEvent.click(deleteButton());
    });

    expect(screen.queryByRole("dialog") ?? screen.queryByRole("alertdialog")).not.toBeNull();
    expect(api.delete).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenLastCalledWith([]);
  });
});
