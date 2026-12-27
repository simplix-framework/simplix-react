// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import React from "react";

import { ListDetail } from "../../crud/patterns/list-detail";

// A design naming its own detail width, as clarity does.
beforeEach(() => document.documentElement.style.setProperty("--detail-panel-width", "440px"));
afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty("--detail-panel-width");
});

const columns = (props: { listWidth?: number; detailWidth?: number }) => {
  const { container } = render(
    <ListDetail variant="panel" activePanel="detail" {...(props as object)}>
      <ListDetail.List>List</ListDetail.List>
      <ListDetail.Detail>Detail</ListDetail.Detail>
    </ListDetail>,
  );
  return (container.querySelector("section") as HTMLElement).style.gridTemplateColumns;
};

describe("ListDetail width under a design that names one", () => {
  it("takes the design's width only where the screen names none", () => {
    expect(columns({})).toBe("1fr 16px 440px");
  });

  it("keeps the detail width the screen passes", () => {
    expect(columns({ detailWidth: 600 })).toBe("1fr 16px 600px");
  });

  it("keeps the list width the screen passes", () => {
    expect(columns({ listWidth: 500 })).toBe("500px 16px 1fr");
  });
});

describe("ListDetail in a window that changes", () => {
  it("takes the width the design names for the new window, and keeps the one a screen passes", () => {
    const tree = (detailWidth?: number) => (
      <ListDetail variant="panel" activePanel="detail" detailWidth={detailWidth}>
        <ListDetail.List>List</ListDetail.List>
        <ListDetail.Detail>Detail</ListDetail.Detail>
      </ListDetail>
    );
    const { container, rerender } = render(tree());
    const drawn = () => (container.querySelector("section") as HTMLElement).style.gridTemplateColumns;
    expect(drawn()).toBe("1fr 16px 440px");
    // A media query of the design's stylesheet changes what the property reads as, and no attribute.
    const read = vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "320px" } as unknown as CSSStyleDeclaration);
    act(() => void window.dispatchEvent(new Event("resize")));
    read.mockRestore();
    expect(drawn()).toBe("1fr 16px 320px");
    rerender(tree(600));
    expect(drawn()).toBe("1fr 16px 600px");
  });
});

describe("ListDetail switching presentation", () => {
  it("re-renders from a panel to a drawer and back without changing its hooks", () => {
    const tree = (variant: "panel" | "drawer") => (
      <ListDetail variant={variant} activePanel="detail">
        <ListDetail.List>List</ListDetail.List>
        <ListDetail.Detail>Detail</ListDetail.Detail>
      </ListDetail>
    );
    const { rerender } = render(tree("panel"));
    expect(() => rerender(tree("drawer"))).not.toThrow();
    expect(() => rerender(tree("panel"))).not.toThrow();
  });
});
