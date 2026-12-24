import { useEffect, useState } from "react";

/** The waits before a load that failed is asked for again, in milliseconds; the last one repeats. */
const RETRY_DELAYS_MS = [1_000, 3_000, 10_000, 30_000] as const;

/** Data loaded on first use and kept for every later reader. */
export interface LazyData<T> {
  /** Loads the data, or answers what is already held. A load that failed is asked for again by the next call. */
  load: () => Promise<T>;
  /** Reads the data in a component: `null` until it has arrived, asked for again while the component stands and the load fails. */
  useData: () => T | null;
}

/**
 * Keeps a large module out of the first bundle: it is loaded by the first component that reads it
 * and shared by every later one.
 *
 * @remarks
 * A load that fails is not kept. A connection that broke off once would otherwise leave every
 * reader without the data until the page is loaded again: a phone field without its calling code
 * refuses the number a person types.
 *
 * @param source - Starts the load, usually a dynamic `import`.
 * @returns the loader and the hook that reads it
 *
 * @example
 * ```ts
 * const flags = createLazyData(() => import("country-flag-icons/react/3x2"));
 * const useFlags = flags.useData;
 * ```
 */
export function createLazyData<T>(source: () => Promise<T>): LazyData<T> {
  let cached: { readonly value: T } | null = null;
  let pending: Promise<T> | null = null;

  const load = (): Promise<T> => {
    if (cached) return Promise.resolve(cached.value);
    pending ??= source().then(
      (value) => {
        cached = { value };
        return value;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };

  const useData = (): T | null => {
    const [held, setHeld] = useState(cached);

    useEffect(() => {
      if (held) return;
      let mounted = true;
      let failures = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ask = () => {
        load().then(
          () => {
            if (mounted) setHeld(cached);
          },
          () => {
            if (!mounted) return;
            timer = setTimeout(ask, RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)]);
            failures += 1;
          },
        );
      };
      ask();
      return () => {
        mounted = false;
        clearTimeout(timer);
      };
    }, [held]);

    return held ? held.value : null;
  };

  return { load, useData };
}
