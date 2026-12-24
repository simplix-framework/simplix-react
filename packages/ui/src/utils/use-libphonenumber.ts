import type * as Libphonenumber from "libphonenumber-js";

import { createLazyData } from "./lazy-data";

/** The full `libphonenumber-js` module surface, loaded on demand. */
export type LibphonenumberModule = typeof Libphonenumber;

const library = createLazyData<LibphonenumberModule>(() => import("libphonenumber-js"));

/** Loads (and caches) the libphonenumber-js module. */
export function loadLibphonenumber(): Promise<LibphonenumberModule> {
  return library.load();
}

/**
 * Lazily loads `libphonenumber-js` and re-renders once it is available.
 *
 * The library ships a large metadata payload, so it must never be statically
 * imported from component modules — screens without a phone value would pay
 * for it in the initial bundle. Callers receive `null` until the module is
 * ready and fall back to rendering the raw value. A load that failed is asked
 * for again while the component stands.
 */
export function useLibphonenumber(): LibphonenumberModule | null {
  return library.useData();
}
