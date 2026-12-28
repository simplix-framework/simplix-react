import { pageStorage } from "@simplix-react/headless/storage";
import type { TokenStore } from "../types.js";
import { createWebStorageStore } from "./create-web-storage-store.js";

/**
 * Creates a {@link TokenStore} backed by `sessionStorage`.
 *
 * All keys are automatically prefixed to avoid collisions.
 * Tokens persist only for the current browser tab/session.
 *
 * Where the browser refuses the storage (site data blocked, a full storage) the tokens are held in
 * memory: the reader stays signed in until the page is reloaded, and `storageRefused("session")`
 * says so.
 *
 * @param prefix - Key prefix. Defaults to `"auth:"`.
 *
 * @example
 * ```ts
 * const store = sessionStorageStore("myapp:");
 * store.set("access_token", "abc");
 * // sessionStorage key: "myapp:access_token"
 * ```
 */
export function sessionStorageStore(prefix = "auth:"): TokenStore {
  return createWebStorageStore(pageStorage("session"), prefix);
}
