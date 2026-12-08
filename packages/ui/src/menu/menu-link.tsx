import { type MouseEvent, type ReactNode } from "react";
import { useRouter } from "../adapters/router-provider";
import type { LinkTarget } from "./menu-types";

interface MenuLinkProps {
  href: string;
  linkTarget?: LinkTarget;
  className?: string;
  /**
   * Attributes for the anchor beside its class, such as the `data-part` marks a caller's design
   * declaration draws on (`partAttributes`).
   */
  attributes?: Readonly<Record<string, string>>;
  children: ReactNode;
}

function isExternalUrl(url: string): boolean {
  return /^(https?:\/\/|\/\/)/.test(url);
}

/** Whether the address is a route of the app, which the router may be mounted above. */
function isRoute(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//");
}

/**
 * Router-agnostic menu link.
 *
 * Internal links navigate via the {@link RouterContext} adapter (SPA). When no
 * adapter is provided (no `<RouterContext.Provider>`), or for external / BLANK /
 * WINDOW targets, it renders a plain anchor. Modifier-clicks (cmd/ctrl/shift/alt,
 * middle/right button) fall through to native browser handling so new-tab works.
 *
 * The anchor's `href`, and the address a BLANK or WINDOW target opens, is the route under the path
 * the router is mounted at (the adapter's `buildHref`), so a new tab and a copied link open the app.
 * The click itself navigates by the route as written.
 */
export function MenuLink({ href: route, linkTarget, className, attributes, children }: MenuLinkProps) {
  const router = useRouter();
  const target: LinkTarget = linkTarget ?? "SELF";
  const href = router?.buildHref && isRoute(route) ? router.buildHref(route) : route;

  if (target === "BLANK") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        {...attributes}
      >
        {children}
      </a>
    );
  }

  if (target === "WINDOW") {
    const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      window.open(href, "_blank", "noopener,noreferrer,popup");
    };
    return (
      <a href={href} onClick={handleClick} className={className} {...attributes}>
        {children}
      </a>
    );
  }

  if (isExternalUrl(route) || !router) {
    return (
      <a href={href} className={className} {...attributes}>
        {children}
      </a>
    );
  }

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    e.preventDefault();
    router.navigate(route);
  };

  return (
    <a href={href} onClick={handleClick} className={className} {...attributes}>
      {children}
    </a>
  );
}
