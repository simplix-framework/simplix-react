// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RouterContext, type RouterAdapter } from "../../adapters/router-provider";
import { MenuLink } from "../../menu/menu-link";
import type { LinkTarget } from "../../menu/menu-types";

/** A router mounted at `/console/`, which says so through `buildHref` when `mounted`. */
function adapter(mounted: boolean) {
  return {
    navigate: vi.fn<RouterAdapter["navigate"]>(),
    getSearchParams: () => new URLSearchParams(),
    setSearchParams: () => undefined,
    useCurrentPath: () => "/",
    ...(mounted ? { buildHref: (to: string) => `/console${to}` } : {}),
  } satisfies RouterAdapter;
}

function draw(router: RouterAdapter | null, href: string, linkTarget?: LinkTarget) {
  render(
    <RouterContext.Provider value={router}>
      <MenuLink href={href} linkTarget={linkTarget}>Users</MenuLink>
    </RouterContext.Provider>,
  );
  return screen.getByRole("link", { name: "Users" });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MenuLink under a mounted router", () => {
  it("writes the mounted address in the href and navigates by the route", () => {
    const router = adapter(true);
    const link = draw(router, "/users?page=2");

    expect(link.getAttribute("href")).toBe("/console/users?page=2");
    fireEvent.click(link);
    expect(router.navigate).toHaveBeenCalledWith("/users?page=2");
  });

  it("leaves a modified click to the browser, which opens the mounted address", () => {
    const router = adapter(true);
    const link = draw(router, "/users");

    fireEvent.click(link, { ctrlKey: true });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(link.getAttribute("href")).toBe("/console/users");
  });

  it("opens the mounted address in a new tab", () => {
    const link = draw(adapter(true), "/users", "BLANK");

    expect(link.getAttribute("href")).toBe("/console/users");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("opens the mounted address in a new window", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const link = draw(adapter(true), "/users", "WINDOW");

    expect(link.getAttribute("href")).toBe("/console/users");
    fireEvent.click(link);
    expect(open).toHaveBeenCalledWith("/console/users", "_blank", "noopener,noreferrer,popup");
  });

  it("leaves an external address and a fragment as written", () => {
    const router = adapter(true);

    expect(draw(router, "https://example.com/users").getAttribute("href")).toBe("https://example.com/users");
    cleanup();
    expect(draw(router, "//example.com/users").getAttribute("href")).toBe("//example.com/users");
    cleanup();
    expect(draw(router, "#notes").getAttribute("href")).toBe("#notes");
  });
});

describe("MenuLink without a mounted address", () => {
  it("writes the route as it is when the adapter offers no buildHref", () => {
    const router = adapter(false);
    const link = draw(router, "/users");

    expect(link.getAttribute("href")).toBe("/users");
    fireEvent.click(link);
    expect(router.navigate).toHaveBeenCalledWith("/users");
  });

  it("draws a plain anchor without a router", () => {
    expect(draw(null, "/users").getAttribute("href")).toBe("/users");
  });
});
