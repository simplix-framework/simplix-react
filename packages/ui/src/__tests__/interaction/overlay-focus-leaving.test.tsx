// @vitest-environment jsdom
/**
 * Where the focus goes once a form in a drawer is closed over the question whether to leave it, while each part of the two
 * leaves by an animation of its own: the dimmed ground of a drawer is gone before the drawer, and which of the question and the
 * drawer goes first is a matter of milliseconds. React works by its own scheduler here and not under `act`, which does in one
 * step what a page does in several.
 */
import { useEffect, useRef, useState } from "react";
import { cleanup, render, screen as page } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({ useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }), useLocale: () => "en" }));

import { Dialog, DialogContent, DialogTitle } from "../../base/overlay/dialog";
import { Sheet, SheetContent, SheetTitle } from "../../base/overlay/sheet";
import { ConfirmDialog } from "../../crud/shared/confirm-dialog";
import { useOverlayFocus } from "../../hooks/use-overlay-focus";
import { useOpenedScreen, useScreenFocus } from "../../hooks/use-screen-focus";
import { UIProvider } from "../../provider/ui-provider";
import { endAnimation, focusAsBrowsersDo, leaveByAnimation } from "../helpers/browser-focus";

const part = (slot: string) => `[data-slot="${slot}"]`;
const PARTS = {
  drawer: ["sheet-overlay", "sheet-content", "alert-panel-overlay", "alert-panel-content"].map(part),
  dialog: ["dialog-overlay", "dialog-content", "alert-panel-overlay", "alert-panel-content"].map(part),
};
/** Every order in which the parts can go. */
const ordersOf = (parts: readonly string[]): string[][] => (parts.length < 2 ? [[...parts]] : parts.flatMap((one, at) => ordersOf([...parts.slice(0, at), ...parts.slice(at + 1)]).map((rest) => [one, ...rest])));

let restore: () => void;
let motion: ReturnType<typeof leaveByAnimation>;
beforeEach(() => {
  restore = focusAsBrowsersDo();
  motion = leaveByAnimation([...PARTS.drawer, ...PARTS.dialog].join(", "));
  window.history.replaceState(null, "", "/people");
});
afterEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  cleanup();
  motion.stop();
  restore();
  vi.unstubAllGlobals();
});

const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const press = (name: string) => {
  const button = page.getByText(name);
  button.focus();
  button.click();
};

/** What is drawn: the shape of the form, and whether its question is drawn in it or by the page beside it. */
interface Drawn {
  readonly shape: "drawer" | "dialog";
  readonly question: "in the form" | "beside it";
}

/** A form that asks before it is left. */
function Form({ shape, question, open, onClose }: Drawn & { readonly open: boolean; readonly onClose: () => void }) {
  const [asking, setAsking] = useState(false);
  const asked = (
    <ConfirmDialog
      open={asking}
      onOpenChange={setAsking}
      title="Unsaved changes"
      confirmLabel="Leave"
      cancelLabel="Stay"
      onConfirm={() => {
        setAsking(false);
        onClose();
      }}
    />
  );
  const [Root, Content, Title] = shape === "drawer" ? ([Sheet, SheetContent, SheetTitle] as const) : ([Dialog, DialogContent, DialogTitle] as const);
  return (
    <>
      <Root open={open} onOpenChange={() => setAsking(true)}>
        <Content aria-describedby={undefined}>
          <Title>New entry</Title>
          <textarea aria-label="Reason" />
          <button type="button" onClick={() => setAsking(true)}>Cancel</button>
          {question === "in the form" ? asked : null}
        </Content>
      </Root>
      {question === "beside it" ? asked : null}
    </>
  );
}

/** A console with two screens. The second one opens with its form. */
function Console(drawn: Drawn) {
  const region = useRef<HTMLElement>(null);
  const [path, setPath] = useState("/people");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  useScreenFocus(region);
  useOpenedScreen(region, path);
  useEffect(() => setTitle(path === "/people" ? "People" : "Watchlist"), [path]);
  return (
    <main ref={region}>
      <h1>{title}</h1>
      {path === "/people" ? (
        <button
          type="button"
          onClick={() => {
            window.history.pushState(null, "", "/watchlist");
            setPath("/watchlist");
            setOpen(true);
          }}
        >
          Add to the watchlist
        </button>
      ) : (
        <section>
          <button type="button" onClick={() => setOpen(true)}>New</button>
          <Form {...drawn} open={open} onClose={() => setOpen(false)} />
        </section>
      )}
    </main>
  );
}

/** Closes the form from its field by Escape and over the question, and lets the parts go in an order. */
async function leave(order: readonly string[]) {
  const field = page.getByLabelText("Reason");
  field.focus();
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await task();
  press("Leave");
  const reached: EventTarget[] = [];
  const listen = (event: Event) => void reached.push(event.target!);
  document.addEventListener("focusin", listen);
  await task();
  for (const one of order) {
    endAnimation(one);
    await task();
  }
  await task(20);
  document.removeEventListener("focusin", listen);
  // A form on its way out is no place to be led to, and to have read out, for the blink it still stands.
  expect(reached).not.toContain(field);
  expect(page.queryByLabelText("Reason")).toBeNull();
  expect(page.queryByText("Leave")).toBeNull();
}
const held = () => (document.activeElement === document.body ? "the page" : document.activeElement?.textContent || document.activeElement?.tagName);
const words = (order: readonly string[]) => order.map((one) => one.slice(12, -2)).join(", ");

const DRAWN = (["drawer", "dialog"] as const).flatMap((shape) => (["in the form", "beside it"] as const).map((question) => [shape, question] as const));
describe.each(DRAWN)("a form in a %s that is left over its question, drawn %s", (shape, question) => {
  it.each(ordersOf(PARTS[shape]).map((order) => [words(order), order] as const))("gives the focus to the heading of the screen it opened with: %s", async (_name, order) => {
    render(<UIProvider><Console shape={shape} question={question} /></UIProvider>);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
    press("Add to the watchlist");
    await task(20);
    await leave(order);
    expect(held()).toBe("Watchlist");
  });

  it.each(ordersOf(PARTS[shape]).map((order) => [words(order), order] as const))("gives it back to the button of the screen it was opened from: %s", async (_name, order) => {
    render(<UIProvider><Console shape={shape} question={question} /></UIProvider>);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
    press("Add to the watchlist");
    await task(20);
    await leave(PARTS[shape]);
    press("New");
    await task(20);
    await leave(order);
    expect(held()).toBe("New");
  });

  it("gives it back to the form where the reader stays", async () => {
    render(<UIProvider><Console shape={shape} question={question} /></UIProvider>);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
    press("Add to the watchlist");
    await task(20);
    press("Cancel");
    await task();
    press("Stay");
    await task();
    for (const one of PARTS[shape].slice(2)) {
      endAnimation(one);
      await task();
    }
    await task(20);
    expect(held()).toBe("Cancel");
  });
});

it("gives the focus to the heading where what was opened over a form outlives it", async () => {
  function Page() {
    const region = useRef<HTMLElement>(null);
    const [open, setOpen] = useState({ form: true, picker: false });
    useScreenFocus(region);
    return (
      <>
        <main ref={region}><h1>Watchlist</h1></main>
        <Sheet open={open.form}>
          <SheetContent aria-describedby={undefined} data-testid="form">
            <SheetTitle>New entry</SheetTitle>
            <button type="button" onClick={() => setOpen({ form: true, picker: true })}>Pick</button>
          </SheetContent>
        </Sheet>
        <Sheet open={open.picker}>
          <SheetContent aria-describedby={undefined} data-testid="picker">
            <SheetTitle>People</SheetTitle>
            <button type="button" onClick={() => setOpen({ form: false, picker: false })}>Give up</button>
          </SheetContent>
        </Sheet>
      </>
    );
  }
  render(<UIProvider><Page /></UIProvider>);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
  await task(20);
  press("Pick");
  await task(20);
  press("Give up");
  await task();
  for (const one of ['[data-testid="form"]', '[data-testid="picker"]', part("sheet-overlay")]) {
    endAnimation(one);
    await task(20);
  }
  expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
  expect(held()).toBe("Watchlist");
});

// A browser may run the timer by which Radix gives the focus back ahead of the task in which React puts the overlay away.
it("does not take the overlay that closes for one that stands under it", async () => {
  let overlay!: ReturnType<typeof useOverlayFocus>;
  function Page() {
    const region = useRef<HTMLElement>(null);
    useScreenFocus(region);
    overlay = useOverlayFocus();
    return (
      <>
        <main ref={region}><h1>Watchlist</h1></main>
        <div ref={overlay.backdropRef} />
        <div ref={overlay.contentRef} tabIndex={-1} data-testid="overlay" />
      </>
    );
  }
  render(<UIProvider><Page /></UIProvider>);
  overlay.rememberOpener();
  const content = page.getByTestId("overlay");
  content.addEventListener("closes", overlay.returnFocus);
  content.dispatchEvent(new CustomEvent("closes", { cancelable: true }));
  expect(held()).toBe("Watchlist");
});
