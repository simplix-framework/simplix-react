// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Button } from "../../base/controls/button";
import { RadioGroup, RadioGroupItem } from "../../base/inputs/radio-group";
import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { Sheet, SheetContent, SheetTitle } from "../../base/overlay/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../../base/navigation/dropdown-menu";
import { ActionBar } from "../../crud/shared/action-bar";
import { ConfirmDialog } from "../../crud/shared/confirm-dialog";
import { UIProvider } from "../../provider/ui-provider";
import { focusAsBrowsersDo, menusLeaveByAnimation } from "../helpers/browser-focus";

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

it("goes back to what the first dialog was opened from, also where the question over it left the focus with a field", async () => {
  function Page() {
    const [form, setForm] = useState(false);
    const [asked, setAsked] = useState(false);
    const answered = () => {
      setAsked(false);
      queueMicrotask(() => document.getElementById("day")!.focus());
    };
    return (
      <>
        <button type="button" disabled={asked} onClick={() => setForm(true)}>Edit</button>
        <Dialog open={form} onOpenChange={setForm}>
          <DialogContent showCloseButton={false}>
            <DialogTitle>Visit</DialogTitle>
            <input id="day" />
            <button type="button" onClick={() => setAsked(true)}>Send</button>
            <button type="button" onClick={() => setForm(false)}>Leave</button>
          </DialogContent>
        </Dialog>
        <Dialog open={asked} onOpenChange={setAsked}>
          <DialogContent showCloseButton={false}>
            <DialogTitle>Sure?</DialogTitle>
            <button type="button" onClick={answered}>Yes</button>
          </DialogContent>
        </Dialog>
      </>
    );
  }
  render(<Page />);
  for (const name of ["Edit", "Send", "Yes", "Leave"]) {
    act(() => screen.getByText(name).focus());
    fireEvent.click(screen.getByText(name));
    await settle();
  }
  expect(held()).toBe("Edit");
});

describe("an overlay opened from an entry of a menu", () => {
  let menus: ReturnType<typeof menusLeaveByAnimation>;
  let stopFocusing: () => void;
  beforeEach(() => {
    menus = menusLeaveByAnimation();
    stopFocusing = focusAsBrowsersDo();
  });
  afterEach(() => {
    cleanup();
    menus.stop();
    stopFocusing();
    vi.restoreAllMocks();
  });

  const enter = async (control: HTMLElement) => {
    act(() => control.focus());
    fireEvent.keyDown(control, { key: "Enter" });
    await settle();
  };
  const entry = (name: string) => screen.getByRole("menuitem", { name });

  interface Asked {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
  }
  const overlays = {
    "a dialog": (asked: Asked) => (
      <Dialog {...asked}>
        <DialogContent showCloseButton={false}><DialogTitle>Move</DialogTitle><button type="button" onClick={() => asked.onOpenChange(false)}>Leave</button></DialogContent>
      </Dialog>
    ),
    "a form in a drawer": (asked: Asked) => (
      <Sheet {...asked}>
        <SheetContent showCloseButton={false}><SheetTitle>Edit</SheetTitle><input /><button type="button" onClick={() => asked.onOpenChange(false)}>Leave</button></SheetContent>
      </Sheet>
    ),
    "a confirmation": (asked: Asked) => <ConfirmDialog {...asked} title="Stop?" cancelLabel="Leave" confirmLabel="Stop" onConfirm={vi.fn()} />,
  };
  const menuOf = (ask: () => void) => (
    <DropdownMenu>
      <DropdownMenuTrigger>More</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={ask}>Open</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Others</DropdownMenuSubTrigger>
          <DropdownMenuSubContent><DropdownMenuItem onSelect={ask}>Open from here</DropdownMenuItem></DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  function Page({ overlay, control = menuOf }: { readonly overlay: (asked: Asked) => ReactNode; readonly control?: (ask: () => void) => ReactNode }) {
    const [open, onOpenChange] = useState(false);
    return (
      <UIProvider>
        {control(() => onOpenChange(true))}
        {overlay({ open, onOpenChange })}
      </UIProvider>
    );
  }
  const leave = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    await settle();
  };

  it.each(Object.entries(overlays))("gives the focus back to the button of the menu once %s is closed", async (_, overlay) => {
    render(<Page overlay={overlay} />);
    await enter(screen.getByText("More"));
    await enter(entry("Open"));
    await menus.end();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(held()).not.toBe("More");
    await leave();
    expect(held()).toBe("More");
  });

  it("gives it back to the button of the menu that a submenu belongs to", async () => {
    render(<Page overlay={overlays["a dialog"]} />);
    await enter(screen.getByText("More"));
    await enter(entry("Others"));
    await enter(entry("Open from here"));
    await menus.end();
    await leave();
    expect(held()).toBe("More");
  });

  it("gives it back to the button that holds the folded verbs of a record, whose menu leaves the focus with the overlay", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(320);
    const verbs = (ask: () => void) => <ActionBar actions={[{ key: "send", label: "Send" }, { key: "stop", label: "Stop it", onClick: ask }]} exit={{ label: "Close" }} />;
    render(<Page overlay={overlays["a dialog"]} control={verbs} />);
    const more = document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
    await enter(more);
    await enter(entry("Stop it"));
    await menus.end();
    await leave();
    expect(document.activeElement).toBe(more);
  });

  it("leaves it with the button of the menu where the overlay is closed before the menu has left", async () => {
    render(<Page overlay={overlays["a dialog"]} />);
    await enter(screen.getByText("More"));
    await enter(entry("Open"));
    await leave();
    await menus.end();
    expect(held()).toBe("More");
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

describe("an overlay whose first control stands below its fold", () => {
  const nativeFocus = HTMLElement.prototype.focus;

  // jsdom lays nothing out: a focus that asks for no quiet scrolls the body as a browser does.
  const scrollOnFocus = () =>
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
      nativeFocus.call(this, options);
      const body = this.closest("[data-testid='scroller']");
      if (body && !options?.preventScroll) body.scrollTop = 423;
    });

  afterEach(() => vi.restoreAllMocks());

  const Choice = () => (
    <div data-testid="scroller">
      <p>The two names differ.</p>
      <RadioGroup defaultValue="b" aria-label="Kept address">
        <RadioGroupItem value="a" aria-label="First" />
        <RadioGroupItem value="b" aria-label="Second" />
      </RadioGroup>
    </div>
  );

  it("opens a dialog at its top, with the focus on the dialog", async () => {
    scrollOnFocus();
    render(
      <Dialog defaultOpen>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Confirm the merge</DialogTitle>
          <Choice />
        </DialogContent>
      </Dialog>,
    );
    await settle();
    expect(screen.getByTestId("scroller").scrollTop).toBe(0);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
  });

  it("opens a sheet at its top", async () => {
    scrollOnFocus();
    render(
      <Sheet defaultOpen>
        <SheetContent showCloseButton={false}>
          <SheetTitle>Confirm the merge</SheetTitle>
          <Choice />
        </SheetContent>
      </Sheet>,
    );
    await settle();
    expect(screen.getByTestId("scroller").scrollTop).toBe(0);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
  });

  it("leaves the focus on the choice that is set where nothing had to scroll", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Confirm the merge</DialogTitle>
          <Choice />
        </DialogContent>
      </Dialog>,
    );
    await settle();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Second" }));
  });

  it("stays at its top where the overlay before it closed in the same press", async () => {
    function TwoSteps() {
      const [confirming, setConfirming] = useState(false);
      return (
        <>
          <Dialog open={!confirming}>
            <DialogContent showCloseButton={false}>
              <DialogTitle>Merge</DialogTitle>
              <button type="button" onClick={() => setConfirming(true)}>Preview</button>
            </DialogContent>
          </Dialog>
          <Dialog open={confirming}>
            <DialogContent showCloseButton={false}>
              <DialogTitle>Confirm the merge</DialogTitle>
              <Choice />
            </DialogContent>
          </Dialog>
        </>
      );
    }
    scrollOnFocus();
    render(<TwoSteps />);
    await settle();
    act(() => screen.getByText("Preview").focus());
    fireEvent.click(screen.getByText("Preview"));
    await settle();
    await settle();
    expect(screen.getByTestId("scroller").scrollTop).toBe(0);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
  });

  it("opens where the caller puts the focus", async () => {
    scrollOnFocus();
    render(
      <Dialog defaultOpen>
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            screen.getByRole("radio", { name: "First" }).focus();
          }}
        >
          <DialogTitle>Confirm the merge</DialogTitle>
          <Choice />
        </DialogContent>
      </Dialog>,
    );
    await settle();
    expect(screen.getByTestId("scroller").scrollTop).toBe(423);
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "First" }));
  });
});
