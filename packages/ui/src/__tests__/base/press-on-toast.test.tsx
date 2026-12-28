// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@simplix-react/i18n/react")>()),
  useTranslation: () => ({ t: (key: string) => key, locale: "en" }),
}));

import { ToastContainer } from "../../base/feedback/toast-container";
import { addToast, removeToast, useToastStore } from "../../base/feedback/toast-store";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { Sheet, SheetContent, SheetTitle } from "../../base/overlay/sheet";

const ids: string[] = [];
function Ids() {
  ids.splice(0, ids.length, ...useToastStore().map((toast) => toast.id));
  return null;
}

/** The message of an action over an open overlay, with the layer's own listener in place. */
async function opened(kind: "dialog" | "sheet") {
  const onOpenChange = vi.fn();
  const inside = <button type="button">Cancel</button>;
  render(
    <>
      {kind === "dialog" ? (
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent aria-describedby={undefined}><DialogTitle>Check in</DialogTitle>{inside}</DialogContent>
        </Dialog>
      ) : (
        <Sheet open onOpenChange={onOpenChange}>
          <SheetContent aria-describedby={undefined}><SheetTitle>Check in</SheetTitle>{inside}</SheetContent>
        </Sheet>
      )}
      <Ids />
      <ToastContainer />
    </>,
  );
  act(() => void addToast({ type: "success", message: "Recorded" }));
  // Radix listens for a press outside from the next turn on.
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  return onOpenChange;
}

const press = (target: Element) => {
  fireEvent.pointerDown(target);
  fireEvent.click(target);
};

afterEach(() => {
  act(() => ids.slice().forEach((id) => removeToast(id)));
  cleanup();
});

describe("a toast over an open overlay", () => {
  it.each(["dialog", "sheet"] as const)("is put away without closing the %s under it", async (kind) => {
    const onOpenChange = await opened(kind);
    press(screen.getByText("Recorded").closest('[data-slot="toast"]')!.querySelector("button")!);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each(["dialog", "sheet"] as const)("leaves a press beside the %s to close it", async (kind) => {
    const onOpenChange = await opened(kind);
    press(document.body);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
