// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { afterEach, describe, it, expect, vi, beforeEach } from "vitest";

afterEach(cleanup);

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => true,
  }),
}));

import { QueryFallback } from "../../crud/shared/query-fallback";

describe("QueryFallback", () => {
  beforeEach(() => {
    // Reset URL to clean state
    window.history.replaceState(null, "", "/");
  });

  it("renders spinner when loading", () => {
    const { container } = render(
      <QueryFallback isLoading={true} />,
    );
    const spinner = container.querySelector("[data-slot='query-fallback-spinner']");
    expect(spinner).toBeTruthy();
  });

  it("renders not found text when not loading and no onNotFound", () => {
    render(<QueryFallback isLoading={false} />);
    expect(screen.getByText("common.notFound")).toBeTruthy();
  });

  it("renders custom notFoundMessage when not loading and no onNotFound", () => {
    render(
      <QueryFallback isLoading={false} notFoundMessage="Pet not found." />,
    );
    expect(screen.getByText("Pet not found.")).toBeTruthy();
  });

  it("renders not-found dialog when not loading and onNotFound is provided", async () => {
    const onNotFound = vi.fn();
    render(
      <QueryFallback
        isLoading={false}
        onNotFound={onNotFound}
        notFoundMessage="Item not found"
      />,
    );

    // The dialog should open (rendered via ConfirmDialog)
    await waitFor(() => {
      expect(screen.getByText("common.notFoundTitle")).toBeTruthy();
    });
  });

  it("does not render dialog when still loading", () => {
    const onNotFound = vi.fn();
    const { container } = render(
      <QueryFallback isLoading={true} onNotFound={onNotFound} />,
    );
    // Should show spinner, not dialog
    expect(container.querySelector("[data-slot='query-fallback-spinner']")).toBeTruthy();
  });

  it("calls onNotFound and cleans URL params on confirm", async () => {
    // Set up URL with id and mode params
    window.history.replaceState(null, "", "/?id=123&mode=edit");

    const onNotFound = vi.fn();
    render(
      <QueryFallback
        isLoading={false}
        onNotFound={onNotFound}
      />,
    );

    // Wait for the dialog to open (effect triggers setDialogOpen)
    await waitFor(() => {
      expect(screen.getByText("common.notFoundTitle")).toBeTruthy();
    });

    // The confirm button text is t("common.confirm")
    const confirmBtn = screen.getByText("common.confirm");
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onNotFound).toHaveBeenCalled();
    });

    // URL params should be cleaned
    const url = new URL(window.location.href);
    expect(url.searchParams.get("id")).toBeNull();
    expect(url.searchParams.get("mode")).toBeNull();
  });

  it("says that a read failed, and never that the record does not exist", () => {
    render(<QueryFallback isLoading={false} isError notFoundMessage="Pet not found." />);
    expect(screen.getByRole("alert").textContent).toContain("common.loadFailedTitle");
    expect(screen.getByText("common.loadFailedDescription")).toBeTruthy();
    expect(screen.queryByText("Pet not found.")).toBeNull();
    // No way to read again was given, so no button promises one.
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers to read again where the caller gives the read", () => {
    const onRetry = vi.fn();
    render(<QueryFallback isLoading={false} isError onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("opens no not-found dialog for a failed read", () => {
    const onNotFound = vi.fn();
    render(<QueryFallback isLoading={false} isError onNotFound={onNotFound} onRetry={() => {}} />);
    expect(screen.queryByText("common.notFoundTitle")).toBeNull();
    expect(screen.getByRole("button", { name: "common.retry" })).toBeTruthy();
  });

  it("draws the spinner while a failed read is read again from nothing", () => {
    const { container } = render(<QueryFallback isLoading isError onRetry={() => {}} />);
    expect(container.querySelector("[data-slot='query-fallback-spinner']")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
