// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
}));

import { UploadProgressBar } from "../../fields/file-attachment/atoms/upload-progress-bar";
import { FileActionButton } from "../../fields/file-attachment/components/file-action-button";
import { FileListItem } from "../../fields/file-attachment/components/file-list-item";
import { FileSection } from "../../fields/file-attachment/components/file-section";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

describe("FileListItem", () => {
  it("draws a stored file as its name over its size, with no upload mark", () => {
    const { container } = render(<FileListItem name="policy.pdf" sizeLabel="2.4 MB" status="completed" iconSlot={<i />} hideHandle />);
    expect(screen.getByText("policy.pdf")).toBeTruthy();
    expect(container.querySelector('[data-slot="file-list-item-caption"]')?.textContent).toBe("2.4 MB");
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(container.querySelector('[data-slot="file-list-item-spin"]')).toBeNull();
  });

  it("says an upload is on its way, and turns a mark and moves a bar while it is", () => {
    const { container } = render(<FileListItem name="policy.pdf" sizeLabel="2.4 MB" status="uploading" progress={0} iconSlot={<i />} hideHandle />);
    const caption = container.querySelector('[data-slot="file-list-item-caption"]');
    expect(caption?.textContent).toBe("file.status.uploading");
    expect(caption?.getAttribute("data-tone")).toBe("upload");
    expect(container.querySelector('[data-slot="file-list-item-spin"]')).not.toBeNull();
    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
  });

  it("says a failed upload failed, in the failure tone, over what the server said", () => {
    const { container } = render(<FileListItem name="policy.pdf" status="error" errorMessage="storage is down" iconSlot={<i />} hideHandle />);
    const caption = container.querySelector('[data-slot="file-list-item-caption"]');
    expect(caption?.textContent).toBe("file.status.failed");
    expect(caption?.getAttribute("data-tone")).toBe("failed");
    expect(container.querySelector('[data-slot="file-list-item"]')?.getAttribute("data-tone")).toBe("error");
    expect(screen.getByText("storage is down")).toBeTruthy();
  });

  it("says it once where the server gave no reason, since the message is then the caption's own words", () => {
    const { container } = render(<FileListItem name="policy.pdf" status="error" errorMessage="file.status.failed" iconSlot={<i />} hideHandle />);
    expect(screen.getAllByText("file.status.failed")).toHaveLength(1);
    expect(container.querySelector('[data-slot="file-list-item-error"]')).toBeNull();
    for (const words of [en, ja, ko]) expect(words.file.uploadFailed).toBe(words.file.status.failed);
  });
});

describe("UploadProgressBar", () => {
  it("fills the track to a progress the transport reported", () => {
    const { container } = render(<UploadProgressBar value={40} />);
    const fill = container.querySelector<HTMLElement>('[data-slot="upload-progress-bar-fill"]');
    expect(fill?.style.width).toBe("40%");
    expect(fill?.getAttribute("data-known")).toBe("true");
    expect(container.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("40");
  });

  it("moves across the track, with no value, while no progress is known", () => {
    const { container } = render(<UploadProgressBar value={0} />);
    const fill = container.querySelector<HTMLElement>('[data-slot="upload-progress-bar-fill"]');
    expect(fill?.style.width).toBe("");
    expect(fill?.getAttribute("data-known")).toBe("false");
    expect(container.querySelector('[role="progressbar"]')?.hasAttribute("aria-valuenow")).toBe(false);
  });
});

describe("FileActionButton", () => {
  it("is named by its action where no shell provides a tooltip scope", () => {
    render(<FileActionButton kind="download" />);
    expect(screen.getByRole("button", { name: "file.action.download" })).toBeTruthy();
  });

  it("draws the retry of a failed upload in the failure tone", () => {
    render(<FileActionButton kind="retry" />);
    expect(screen.getByRole("button", { name: "file.action.retry" }).getAttribute("data-part-retry")).toBe("true");
    cleanup();
    render(<FileActionButton kind="delete" />);
    expect(screen.getByRole("button", { name: "file.action.delete" }).getAttribute("data-part-retry")).toBe("false");
  });
});

describe("FileSection", () => {
  const item = { localId: "a", status: "completed" as const, progress: 100, attachment: { attachmentId: "a", originalName: "policy.pdf", fileSize: 10 } };
  const handlers = { onReorder: vi.fn(), onDelete: vi.fn(), onEdit: vi.fn(), onRetry: vi.fn(), onCancel: vi.fn() };

  it("heads its rows with a title and a count", () => {
    const { container } = render(<FileSection type="file" descriptionLanguage="en" items={[item]} {...handlers} />);
    expect(container.querySelector('[data-slot="file-section-header"]')).not.toBeNull();
  });

  it("draws the row alone, with no header and no drag handle, when bare", () => {
    const { container } = render(<FileSection type="file" bare descriptionLanguage="en" items={[item]} {...handlers} />);
    expect(container.querySelector('[data-slot="file-section-header"]')).toBeNull();
    expect(container.querySelector('[data-slot="file-list-item"]')).not.toBeNull();
    expect(screen.queryByRole("button", { name: "file.handle.reorder" })).toBeNull();
  });
});
