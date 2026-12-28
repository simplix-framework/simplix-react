// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { AttachmentRecord, FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const stored = (id: string) => ({ attachmentId: id, originalName: `${id}.txt` }) as AttachmentRecord;

function setup(upload: FileFieldApi["upload"], initial: AttachmentRecord[] = []) {
  const onFailedCountChange = vi.fn();
  const api = { upload, list: vi.fn(), delete: vi.fn() } as FileFieldApi;
  const view = render(<FileField label="Attachment" value={[]} initialAttachments={initial} onChange={vi.fn()} api={api} onFailedCountChange={onFailedCountChange} />);
  const pick = async (...names: string[]) => {
    const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: names.map((name) => new File(["x"], name, { type: "text/plain" })) } });
    });
  };
  return { ...view, onFailedCountChange, pick };
}

describe("FileField onFailedCountChange", () => {
  it("reports how many files stand in the field that could not be uploaded", async () => {
    const { onFailedCountChange, pick } = setup(async (file) => {
      if (file.name.startsWith("bad")) throw new Error("refused");
      return stored(file.name);
    });
    await pick("bad-1.txt", "good.txt", "bad-2.txt");
    expect(onFailedCountChange.mock.calls.map(([count]) => count)).toEqual([1, 2]);
  });

  it("reports none while a failed file is sent again, and none once it arrived", async () => {
    let finish: (record: AttachmentRecord) => void = () => undefined;
    const upload = vi.fn<FileFieldApi["upload"]>().mockRejectedValueOnce(new Error("offline")).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const { onFailedCountChange, pick, container } = setup(upload);
    await pick("a.txt");
    expect(onFailedCountChange).toHaveBeenLastCalledWith(1);
    const again = [...container.querySelectorAll<HTMLButtonElement>('[data-status="error"] button')].find((one) => /retry|again/i.test(one.getAttribute("aria-label") ?? one.title));
    await act(async () => again?.click());
    expect(onFailedCountChange).toHaveBeenLastCalledWith(0);
    await act(async () => finish(stored("a")));
    expect(onFailedCountChange.mock.calls.map(([count]) => count)).toEqual([1, 0]);
  });

  it("reports none when the field goes away over a failed file, so a held form is released", async () => {
    const { onFailedCountChange, pick, unmount } = setup(async () => { throw new Error("refused"); });
    await pick("a.txt");
    onFailedCountChange.mockClear();
    unmount();
    expect(onFailedCountChange).toHaveBeenCalledWith(0);
  });

  // No layout is computed here, so the class is what can be held: with it, Chrome drew neither the failed
  // row nor its retry once the form's message arrived with the failure.
  it("draws its rows in no container, which a message arriving with the failure would leave undrawn", async () => {
    const { pick, container } = setup(async () => { throw new Error("refused"); });
    await pick("a.txt");
    expect(container.querySelector('[data-status="error"]')?.closest('[class*="@container"]')).toBeNull();
  });

  it("reports nothing for a field whose files all stand in the server", () => {
    const { onFailedCountChange, unmount } = setup(vi.fn(), [stored("a")]);
    unmount();
    expect(onFailedCountChange).not.toHaveBeenCalled();
  });
});
