import type { Ref } from "react";

/** Hands one element to several refs. */
export function assignRefs<T>(value: T | null, ...refs: readonly (Ref<T> | undefined)[]): void {
  for (const ref of refs) {
    if (typeof ref === "function") ref(value);
    else if (ref) ref.current = value;
  }
}
