// @vitest-environment jsdom
import { type ReactNode, useEffect, useRef, useState } from "react";
import { act, cleanup, render, screen as page } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useOpenedScreen, useScreenFocus } from "../../hooks/use-screen-focus";
import { focusAsBrowsersDo } from "../helpers/browser-focus";

/** Where the focus goes once a reader opens another screen from the menu, or by a link of the one before. */

let restore: () => void;
beforeEach(() => {
  restore = focusAsBrowsersDo();
  window.history.replaceState(null, "", "/visits");
});
afterEach(() => {
  cleanup();
  restore();
  Reflect.deleteProperty(navigator, "userActivation");
  vi.useRealTimers();
});

let show: (path: string) => void;
/** A console: a menu, and a region whose screens state their title in an effect, as a page header does. */
function Console({ screens }: { readonly screens: Readonly<Record<string, ReactNode>> }) {
  const region = useRef<HTMLElement>(null);
  const [path, setPath] = useState("/visits");
  const [title, setTitle] = useState("");
  show = (next) => {
    window.history.pushState(null, "", next);
    setPath(next);
  };
  useScreenFocus(region);
  useOpenedScreen(region, path);
  useEffect(() => setTitle(path === "/plain" ? "" : path.slice(1)), [path]);
  return (
    <>
      <nav>
        <button type="button">Menu</button>
      </nav>
      <main ref={region}>
        {title ? <h1>{title}</h1> : null}
        {screens[path] ?? <button type="button">First of {path}</button>}
      </main>
    </>
  );
}
const later = (ms = 20) => act(async () => void (await new Promise((done) => setTimeout(done, ms))));
const open = async (path: string) => {
  act(() => show(path));
  await later();
};
const held = () => document.activeElement;

describe("a screen that is opened", () => {
  it("takes the focus on its heading, from the entry of the menu that was pressed", async () => {
    render(<Console screens={{}} />);
    await later();
    expect(held()).toBe(document.body);
    act(() => page.getByText("Menu").focus());
    await open("/people");
    expect(held()?.tagName).toBe("H1");
    expect(held()?.textContent).toBe("people");
  });

  it("takes it from a link of the screen before, which went away with it", async () => {
    render(<Console screens={{ "/visits": <button type="button">To the people</button> }} />);
    act(() => page.getByText("To the people").focus());
    act(() => page.getByText("To the people").click());
    await open("/people");
    expect(held()?.textContent).toBe("people");
  });

  it("takes it from a control that stands on both screens, once that was pressed", async () => {
    render(<Console screens={{ "/visits": <button type="button">Tab</button>, "/people": <button type="button">Tab</button> }} />);
    act(() => page.getByText("Tab").focus());
    act(() => page.getByText("Tab").click());
    const tab = held();
    await open("/people");
    expect(tab?.isConnected).toBe(true);
    expect(held()?.textContent).toBe("people");
  });

  it("takes it on the way back of the browser, from a control that stands on both screens", async () => {
    render(<Console screens={{}} />);
    act(() => page.getByText("First of /visits").focus());
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    await open("/people");
    expect(held()?.textContent).toBe("people");
  });

  it("is read out again on the way back, where the heading that holds the focus states another title", async () => {
    render(<Console screens={{}} />);
    act(() => page.getByText("Menu").focus());
    await open("/people");
    const heard: (string | null)[] = [];
    const listen = (event: Event) => heard.push((event.target as HTMLElement).textContent);
    document.addEventListener("focusin", listen);
    await open("/visits");
    document.removeEventListener("focusin", listen);
    expect(heard).toEqual(["visits"]);
  });

  it("keeps the focus at the field it opens at", async () => {
    // eslint-disable-next-line jsx-a11y/no-autofocus
    render(<Console screens={{ "/new": <input aria-label="Name" autoFocus /> }} />);
    act(() => page.getByText("Menu").focus());
    await open("/new");
    expect(held()).toBe(page.getByLabelText("Name"));
  });

  it("is waited for while it is loaded, and leaves a reader who goes on in the menu", async () => {
    render(<Console screens={{}} />);
    act(() => page.getByText("Menu").focus());
    await open("/plain");
    expect(held()).toBe(page.getByText("Menu"));
    act(() => void held()!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })));
    await later();
    expect(held()).toBe(page.getByText("Menu"));
  });

  it("takes the focus as a whole where it has no heading", async () => {
    vi.useFakeTimers();
    render(<Console screens={{}} />);
    act(() => page.getByText("Menu").focus());
    act(() => show("/plain"));
    act(() => void vi.advanceTimersByTime(6000));
    expect(held()?.tagName).toBe("MAIN");
  });

  it("takes none where nobody opened it", async () => {
    Object.defineProperty(navigator, "userActivation", { configurable: true, value: { hasBeenActive: false } });
    render(<Console screens={{}} />);
    await open("/people");
    expect(held()).toBe(document.body);
  });
});
