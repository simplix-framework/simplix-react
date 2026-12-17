// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FileField } from "../../fields/form/file-field";
import type { FileFieldApi } from "../../fields/file-attachment/types";

afterEach(cleanup);

const api = {} as FileFieldApi;

function chooserAccept(config?: Parameters<typeof FileField>[0]["config"]): string | null {
  const { container } = render(<FileField label="Attachment" value={[]} onChange={vi.fn()} api={api} config={config} />);
  return container.querySelector('input[type="file"]')?.getAttribute("accept") ?? null;
}

describe("FileField chooser filter", () => {
  it("offers the allowed extensions in the file chooser", () => {
    expect(chooserAccept({ allowedExtensions: ["pdf"] })).toBe(".pdf");
  });

  it("offers the allowed MIME types beside the extensions", () => {
    expect(chooserAccept({ allowedExtensions: ["pdf", ".docx"], allowedMimeTypes: ["application/pdf"] })).toBe("application/pdf,.pdf,.docx");
  });

  it("leaves the chooser open to any file when the field takes any", () => {
    expect(chooserAccept()).toBeNull();
    expect(chooserAccept({ allowedExtensions: [] })).toBeNull();
  });
});
