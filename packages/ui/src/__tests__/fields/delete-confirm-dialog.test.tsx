// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
}));

import { DeleteConfirmDialog } from "../../fields/file-attachment/components/delete-confirm-dialog";

describe("DeleteConfirmDialog", () => {
  it("stays as tall as its content on a phone instead of filling the screen", () => {
    render(<DeleteConfirmDialog open onClose={vi.fn()} onConfirm={vi.fn()} fileName="a.pdf" />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).not.toContain("max-sm:inset-4");
    expect(dialog.className).not.toContain("max-sm:max-h-none");
  });
});
