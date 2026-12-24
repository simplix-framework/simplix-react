// @vitest-environment jsdom
import { createRef, type FormEvent } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { Button } from "../../base/controls/button";
import { drawnClasses } from "../helpers/drawn-classes";

afterEach(cleanup);

describe("Button", () => {
  it("renders with default props", () => {
    render(<Button>Click me</Button>);
    const button = screen.getByRole("button", { name: "Click me" });
    expect(button).toBeDefined();
    expect(button.tagName).toBe("BUTTON");
  });

  it("applies default variant classes", () => {
    render(<Button>Default</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("bg-primary");
    expect(drawnClasses(button)).toContain("text-primary-foreground");
  });

  it("applies default rounded-md (less rounded than Badge)", () => {
    render(<Button>Round</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("rounded-md");
  });

  it("applies variant='destructive'", () => {
    render(<Button variant="destructive">Delete</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("bg-destructive");
    expect(drawnClasses(button)).toContain("text-destructive-foreground");
  });

  it("applies variant='outline'", () => {
    render(<Button variant="outline">Outline</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("border");
    expect(drawnClasses(button)).toContain("border-input");
  });

  it("applies variant='secondary'", () => {
    render(<Button variant="secondary">Secondary</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("bg-secondary");
  });

  it("applies variant='ghost'", () => {
    render(<Button variant="ghost">Ghost</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).not.toContain("bg-primary");
    expect(drawnClasses(button)).toContain("hover:bg-accent");
  });

  it("applies variant='link'", () => {
    render(<Button variant="link">Link</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("underline-offset-4");
  });

  it("applies variant='primary' at its label's width", () => {
    render(<Button variant="primary">Primary</Button>);
    const button = screen.getByRole("button");
    // A primary sits beside its secondary at the same measure; a minimum width stretched a short
    // label in a dialog footer.
    expect(drawnClasses(button)).toContain("bg-primary");
    expect(drawnClasses(button)).not.toMatch(/(^|\s)min-w-/);
  });

  it("applies size='sm'", () => {
    render(<Button size="sm">Small</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("h-8");
    expect(drawnClasses(button)).toContain("text-xs");
  });

  it("applies size='lg'", () => {
    render(<Button size="lg">Large</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("h-10");
    expect(drawnClasses(button)).toContain("px-6");
  });

  it("applies size='icon'", () => {
    render(<Button size="icon">I</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("size-9");
  });

  it("applies size='icon-sm'", () => {
    render(<Button size="icon-sm">I</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("size-8");
  });

  it("merges custom className", () => {
    render(<Button className="my-custom">Custom</Button>);
    const button = screen.getByRole("button");
    expect(drawnClasses(button)).toContain("my-custom");
    expect(drawnClasses(button)).toContain("inline-flex");
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Ref</Button>);
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it("supports disabled state", () => {
    render(<Button disabled>Disabled</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveProperty("disabled", true);
  });

  it("fires onClick handler", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("does not fire onClick when disabled", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Click
      </Button>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders the child element with asChild, merging button classes", () => {
    render(
      <Button asChild variant="ghost">
        <a href="/x">Go</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Go" });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/x");
    // Button variant styling is merged onto the anchor.
    expect(drawnClasses(link)).toContain("inline-flex");
  });

  it("defaults type to 'button'", () => {
    render(<Button>Plain</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("button");
  });

  it("keeps an explicit type='submit'", () => {
    render(<Button type="submit">Save</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("submit");
  });

  it("does not submit an enclosing form when type is omitted", () => {
    const onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Inside</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits an enclosing form when type='submit'", () => {
    const onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Save</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("does not inject type in asChild mode", () => {
    render(
      <Button asChild>
        <a href="/x">Go</a>
      </Button>,
    );
    expect(screen.getByRole("link").getAttribute("type")).toBeNull();
  });
});

describe("a button that cannot be pressed and has a reason", () => {
  beforeAll(() => {
    globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  });
  const REASON = "Only a lost or damaged card can be restored.";
  const said = () => screen.queryByRole("tooltip")?.textContent;

  it("takes the focus and says the reason there", async () => {
    render(<Button disabled disabledReason={REASON}>Restore</Button>);
    const button = screen.getByRole("button", { name: "Restore" }) as HTMLButtonElement;
    expect([button.disabled, button.getAttribute("aria-disabled"), button.getAttribute("aria-description")]).toEqual([false, "true", REASON]);
    act(() => button.focus());
    await waitFor(() => expect(said()).toBe(REASON));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(said()).toBeUndefined());
  });

  it("says it on a press, and neither acts, nor submits its form, nor reaches the row it stands on", async () => {
    const onPress = vi.fn();
    const submit = vi.fn((event: FormEvent) => event.preventDefault());
    const row = vi.fn();
    render(
      <div onClick={row}>
        <form onSubmit={submit}>
          <Button type="submit" disabled disabledReason={REASON} onClick={onPress}>Save</Button>
        </form>
      </div>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    await waitFor(() => expect(said()).toBe(REASON));
    expect([onPress, submit, row].map((one) => one.mock.calls.length)).toEqual([0, 0, 0]);
  });

  it("stays an ordinary button while it can be pressed, and a disabled one without a reason or while it loads", () => {
    const { rerender } = render(<Button disabledReason={REASON}>Go</Button>);
    const read = () => { const one = screen.getByRole("button") as HTMLButtonElement; return [one.disabled, one.getAttribute("aria-disabled")]; };
    expect(read()).toEqual([false, null]);
    rerender(<Button disabled>Go</Button>);
    expect(read()).toEqual([true, null]);
    rerender(<Button disabled loading disabledReason={REASON}>Go</Button>);
    expect(read()).toEqual([true, null]);
  });

  it("is drawn as a disabled one", () => {
    render(<Button disabled disabledReason={REASON}>Go</Button>);
    expect(drawnClasses(screen.getByRole("button")).split(" ")).toEqual(expect.arrayContaining(["aria-disabled:opacity-50", "aria-disabled:cursor-not-allowed"]));
  });
});
