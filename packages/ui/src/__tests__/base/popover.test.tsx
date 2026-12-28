// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Popover, PopoverContent, PopoverTrigger } from "../../base/overlay/popover";

afterEach(cleanup);

function panel(className?: string): HTMLElement {
  render(
    <Popover open>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent className={className}>Rows</PopoverContent>
    </Popover>,
  );
  return document.querySelector('[data-slot="popover-content"]') as HTMLElement;
}

describe("the panel of a popover", () => {
  it("is held to the room the window has left, and scrolls inside from there on", () => {
    const classes = panel().className.split(" ");
    expect(classes).toContain("max-h-(--radix-popover-content-available-height)");
    expect(classes).toContain("overflow-y-auto");
  });

  it("leaves both to a body that states its own column", () => {
    const classes = panel("flex max-h-60 flex-col overflow-hidden").className.split(" ");
    expect(classes).toContain("max-h-60");
    expect(classes).toContain("overflow-hidden");
    expect(classes).not.toContain("max-h-(--radix-popover-content-available-height)");
    expect(classes).not.toContain("overflow-y-auto");
  });
});
