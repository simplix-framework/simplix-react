// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(cleanup);

// The words are written with their values, so a test reads what the row would say.
vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    locale: "en",
    exists: () => true,
  }),
}));

import { FileListItem } from "../../fields/file-attachment/components/file-list-item";
import { FileSection } from "../../fields/file-attachment/components/file-section";
import { uploadCaption } from "../../fields/file-attachment/upload-caption";
import type { FileAttachmentItem } from "../../fields/file-attachment/types";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

const MB = 1024 * 1024;

function caption(container: HTMLElement) {
  return container.querySelector('[data-slot="file-list-item-caption"]');
}

describe("uploadCaption", () => {
  it("says only that the file is on its way while no progress is known", () => {
    expect(uploadCaption(0, 8 * MB)).toEqual({ key: "file.status.uploading" });
    expect(uploadCaption(undefined, 8 * MB)).toEqual({ key: "file.status.uploading" });
  });

  it("states the share and what was sent of the whole, in the unit of the whole", () => {
    expect(uploadCaption(42, 8 * MB)).toEqual({ key: "file.status.uploadingProgress", values: { percent: 42, sent: "3.4", total: "8 MB" } });
    expect(uploadCaption(24, 5 * 1024 * MB)).toEqual({ key: "file.status.uploadingProgress", values: { percent: 24, sent: "1.2", total: "5 GB" } });
  });

  it("counts a small file in whole units", () => {
    expect(uploadCaption(50, 300 * 1024)).toEqual({ key: "file.status.uploadingProgress", values: { percent: 50, sent: "150", total: "300 KB" } });
    expect(uploadCaption(50, 800)).toEqual({ key: "file.status.uploadingProgress", values: { percent: 50, sent: "400", total: "800 B" } });
  });

  it("states the share alone for a file whose size is not known", () => {
    expect(uploadCaption(42, undefined)).toEqual({ key: "file.status.uploadingPercent", values: { percent: 42 } });
    expect(uploadCaption(42, 0)).toEqual({ key: "file.status.uploadingPercent", values: { percent: 42 } });
  });

  it("never says more was sent than the whole it shows, and never 100% before the last byte", () => {
    // 8.4 MB reads 「8 MB」 as the size of a stored file does, so what was sent stops at 8.
    expect(uploadCaption(99, 8.4 * MB)).toEqual({ key: "file.status.uploadingProgress", values: { percent: 99, sent: "8.0", total: "8 MB" } });
    expect(uploadCaption(99.6, 8 * MB).values?.percent).toBe(99);
    expect(uploadCaption(140, 8 * MB).values).toEqual({ percent: 100, sent: "8.0", total: "8 MB" });
  });
});

describe("the caption of a file on its way", () => {
  it("states the share and the size sent beside the bar", () => {
    const { container } = render(<FileListItem name="intro.mp4" sizeBytes={8 * MB} status="uploading" progress={42} iconSlot={<i />} hideHandle />);
    expect(caption(container)?.textContent).toBe('file.status.uploadingProgress {"percent":42,"sent":"3.4","total":"8 MB"}');
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("42");
  });

  it("is announced when the upload starts and not at every step of it", () => {
    const started = render(<FileListItem name="intro.mp4" sizeBytes={8 * MB} status="uploading" progress={0} iconSlot={<i />} hideHandle />);
    expect(caption(started.container)?.getAttribute("aria-live")).toBe("polite");
    started.unmount();
    const moving = render(<FileListItem name="intro.mp4" sizeBytes={8 * MB} status="uploading" progress={42} iconSlot={<i />} hideHandle />);
    expect(caption(moving.container)?.hasAttribute("aria-live")).toBe(false);
  });

  it("is the size alone once the file is stored", () => {
    const { container } = render(<FileListItem name="intro.mp4" sizeLabel="8 MB" sizeBytes={8 * MB} status="completed" progress={100} iconSlot={<i />} hideHandle />);
    expect(caption(container)?.textContent).toBe("8 MB");
  });

  it("reads the size of the picked file in a section's row", () => {
    const item: FileAttachmentItem = { localId: "a", file: new File([new Uint8Array(2048)], "notes.txt", { type: "text/plain" }), progress: 50, status: "uploading" };
    const noop = () => undefined;
    const { container } = render(<FileSection bare type="file" descriptionLanguage="en" items={[item]} onReorder={noop} onDelete={noop} onEdit={noop} onRetry={noop} onCancel={noop} />);
    expect(caption(container)?.textContent).toBe('file.status.uploadingProgress {"percent":50,"sent":"1","total":"2 KB"}');
  });
});

describe("the words of an upload", () => {
  it.each([
    ["en", en],
    ["ko", ko],
    ["ja", ja],
  ])("%s states the share, what was sent and the whole", (_code, catalog) => {
    const status = (catalog as { file: { status: Record<string, string> } }).file.status;
    expect(status.uploadingPercent).toContain("{{percent}}%");
    for (const value of ["{{percent}}%", "{{sent}}", "{{total}}"]) expect(status.uploadingProgress).toContain(value);
    expect(status.uploadingProgress.startsWith(status.uploading)).toBe(true);
  });
});
