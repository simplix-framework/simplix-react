// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "../../base/controls/button";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { Sheet, SheetContent, SheetTitle } from "../../base/overlay/sheet";

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
const held = () => (document.activeElement === document.body ? "body" : (document.activeElement?.textContent ?? ""));
const tab = (shiftKey = false) => act(() => void fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", shiftKey }));

afterEach(cleanup);

/** A record with steps: the first opens a second dialog and is replaced by a word once it is done. */
function Steps({ replacement }: { readonly replacement?: string }) {
  const [asked, setAsked] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <>
      <button type="button">Menu behind</button>
      <Dialog defaultOpen>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Check-in</DialogTitle>
          <button type="button">Before</button>
          <div>{done ? (replacement ? <button type="button" key="replaced">{replacement}</button> : <span>Recorded</span>) : <button type="button" onClick={() => setAsked(true)}>Record consent</button>}</div>
          <button type="button">After</button>
        </DialogContent>
      </Dialog>
      <Dialog open={asked} onOpenChange={setAsked}>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Consent</DialogTitle>
          <button type="button" onClick={() => { setDone(true); setAsked(false); }}>Save</button>
        </DialogContent>
      </Dialog>
    </>
  );
}

async function recordConsent(): Promise<void> {
  const opener = screen.getByText("Record consent");
  act(() => opener.focus());
  fireEvent.click(opener);
  await settle();
  act(() => screen.getByText("Save").focus());
  fireEvent.click(screen.getByText("Save"));
  await settle();
}

describe("the focus of a dialog whose opener is gone", () => {
  it("stays in the dialog under it, and Tab goes on from where the opener stood", async () => {
    render(<Steps />);
    await recordConsent();
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    tab();
    expect(held()).toBe("After");
  });

  it("reaches what replaced the opener", async () => {
    render(<Steps replacement="Check out" />);
    await recordConsent();
    tab();
    expect(held()).toBe("Check out");
  });

  it("goes back to the step before with Shift", async () => {
    render(<Steps />);
    await recordConsent();
    tab(true);
    expect(held()).toBe("Before");
  });
});

describe("the focus of a dialog that nothing holds", () => {
  it("is taken back into the dialog by Tab, never to the page behind it", async () => {
    render(<Steps />);
    act(() => screen.getByText("Before").focus());
    act(() => (document.activeElement as HTMLElement).blur());
    expect(held()).toBe("body");
    tab();
    expect(held()).toBe("Before");
  });
});

describe("a sheet that works beside its page", () => {
  it("leaves the focus with what the reader moved on to when it closes", async () => {
    function Beside() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(false)}>Row</button>
          <Sheet open={open} modal={false}>
            <SheetContent showCloseButton={false}><SheetTitle>Record</SheetTitle><button type="button">Edit</button></SheetContent>
          </Sheet>
        </>
      );
    }
    render(<Beside />);
    await settle();
    act(() => screen.getByText("Row").focus());
    fireEvent.click(screen.getByText("Row"));
    await settle();
    expect(held()).toBe("Row");
  });
});

describe("a button that goes off while it holds the focus", () => {
  function Working({ onPress, submit }: { readonly onPress: () => void; readonly submit?: () => void }) {
    const [busy, setBusy] = useState(false);
    return (
      <form onSubmit={(event) => { event.preventDefault(); submit?.(); }}>
        <Button type="submit" loading={busy} onClick={() => { onPress(); setBusy(true); }}>Send</Button>
        <button type="button" onClick={() => setBusy(false)}>Finish</button>
      </form>
    );
  }

  it("keeps the focus, does nothing when pressed again, and is disabled once the focus has left", () => {
    const onPress = vi.fn();
    const submit = vi.fn();
    render(<Working onPress={onPress} submit={submit} />);
    const send = screen.getByRole("button", { name: "Send" });
    act(() => send.focus());
    fireEvent.click(send);
    expect(document.activeElement).toBe(send);
    expect(send.hasAttribute("disabled")).toBe(false);
    expect(send.getAttribute("aria-disabled")).toBe("true");
    submit.mockClear();
    fireEvent.click(send);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    act(() => screen.getByText("Finish").focus());
    expect(send.hasAttribute("disabled")).toBe(true);
    expect(send.hasAttribute("aria-disabled")).toBe(false);
  });

  it("can be pressed again when the work is over, with the focus still on it", () => {
    const onPress = vi.fn();
    render(<Working onPress={onPress} />);
    const send = screen.getByRole("button", { name: "Send" });
    act(() => send.focus());
    fireEvent.click(send);
    fireEvent.click(screen.getByText("Finish"));
    expect(document.activeElement).toBe(send);
    fireEvent.click(send);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("is disabled at once when it does not hold the focus", () => {
    render(<Button disabled>Send</Button>);
    expect(screen.getByRole("button", { name: "Send" }).hasAttribute("disabled")).toBe(true);
  });
});
