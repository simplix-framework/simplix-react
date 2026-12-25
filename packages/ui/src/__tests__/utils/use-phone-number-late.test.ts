// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LibphonenumberModule } from "../../utils/use-libphonenumber";

vi.mock("@simplix-react/i18n/react", () => ({ useLocale: () => "en" }));

// The library as a slow connection gives it: nothing until the test hands it over.
const arrival = vi.hoisted(() => ({ lib: null as LibphonenumberModule | null, tell: new Set<() => void>() }));
vi.mock("../../utils/use-libphonenumber", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useLibphonenumber: () =>
      useSyncExternalStore(
        (listener) => {
          arrival.tell.add(listener);
          return () => arrival.tell.delete(listener);
        },
        () => arrival.lib,
      ),
  };
});

import { usePhoneNumber } from "../../utils/use-phone-number";

afterEach(() => {
  cleanup();
  arrival.lib = null;
});

async function arrive() {
  const lib = await import("libphonenumber-js");
  act(() => {
    arrival.lib = lib;
    arrival.tell.forEach((listener) => listener());
  });
}

function held(initial: string, defaultCountry?: string) {
  return renderHook(() => {
    const [value, setValue] = useState(initial);
    return { value, phone: usePhoneNumber({ value, onChange: setValue, defaultCountry }) };
  });
}

describe("usePhoneNumber before the phone library arrived", () => {
  it("writes what was typed meanwhile under the country it starts from", async () => {
    const { result } = held("", "KR");
    act(() => result.current.phone.setNational("01055500144"));
    // A server refuses this form: no country is written into it.
    expect(result.current.value).toBe("01055500144");
    await arrive();
    await waitFor(() => expect(result.current.value).toBe("+821055500144"));
    expect(result.current.phone.country).toBe("KR");
    expect(result.current.phone.national).toBe("010-5550-0144");
  });

  it("leaves a stored value nobody touched as it is", async () => {
    const { result } = held("01055500144", "KR");
    await arrive();
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    expect(result.current.value).toBe("01055500144");
  });

  it.each(["+1 (415) 555-0132", "001 415 555 0132"])("takes the country of %s, pasted meanwhile, once the library reads it", async (pasted) => {
    for (const from of ["KR", undefined]) {
      const { result } = held("", from);
      act(() => result.current.phone.setNational(pasted));
      await arrive();
      await waitFor(() => expect(result.current.phone.country).toBe("US"));
      expect(result.current.value).toBe("+14155550132");
      expect(result.current.phone.national).toBe("(415) 555-0132");
      cleanup();
      arrival.lib = null;
    }
  });

  it("goes on with the digits typed after the library arrived", async () => {
    const { result } = held("", "KR");
    act(() => result.current.phone.setNational("010"));
    await arrive();
    act(() => result.current.phone.setNational("01055500144"));
    await waitFor(() => expect(result.current.value).toBe("+821055500144"));
  });
});
