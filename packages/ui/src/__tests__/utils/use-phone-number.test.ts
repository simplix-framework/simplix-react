// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useLocale: () => "en",
}));

import { loadLibphonenumber } from "../../utils/use-libphonenumber";
import { usePhoneNumber } from "../../utils/use-phone-number";

afterEach(() => cleanup());

/** The hook under a form that holds the value, as a field's parent does: what is sent comes back as the value. */
function held(initial: string, defaultCountry?: string) {
  const sent = vi.fn();
  const rendered = renderHook(() => {
    const [value, setValue] = useState(initial);
    const phone = usePhoneNumber({
      value,
      onChange: (next) => {
        sent(next);
        setValue(next);
      },
      defaultCountry,
    });
    return { phone, value };
  });
  return { ...rendered, sent };
}

describe("usePhoneNumber", () => {
  it("reads the country and the national form from an E.164 value", async () => {
    await loadLibphonenumber();
    const { result } = held("+821012345678");
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    expect(result.current.phone.national).toBe("010-1234-5678");
    // The countries arrive after the number is read: the option of the country is there once they do.
    await waitFor(() => expect(result.current.phone.selected?.callingCode).toBe("82"));
  });

  it("writes a stored number for reading in the international form, without the trunk prefix", async () => {
    await loadLibphonenumber();
    const { result } = held("+821012345678");
    await waitFor(() => expect(result.current.phone.international).toBe("+82 10 1234 5678"));
    // A value the library cannot read stands as it is, and no value is no text.
    expect(held("12").result.current.phone.international).toBe("12");
    expect(held("").result.current.phone.international).toBe("");
  });

  it("starts from the country given while the value carries none", async () => {
    await loadLibphonenumber();
    const { result } = held("", "KR");
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    expect(result.current.phone.national).toBe("");
  });

  it("sends an edit as E.164 and writes it in the national form", async () => {
    await loadLibphonenumber();
    const { result, sent } = held("", "KR");
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    act(() => result.current.phone.setNational("01099998888"));
    expect(sent).toHaveBeenLastCalledWith("+821099998888");
    expect(result.current.value).toBe("+821099998888");
    expect(result.current.phone.national).toBe("010-9999-8888");
  });

  it("reads the full-width digits of a Japanese input method", async () => {
    await loadLibphonenumber();
    const { result, sent } = held("", "JP");
    await waitFor(() => expect(result.current.phone.country).toBe("JP"));
    act(() => result.current.phone.setNational("０９０１２３４５６７８"));
    expect(sent).toHaveBeenLastCalledWith("+819012345678");
    expect(result.current.phone.national).toBe("090-1234-5678");
  });

  it("writes the digits held under a country picked afterwards", async () => {
    await loadLibphonenumber();
    const { result, sent } = held("", "KR");
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    act(() => result.current.phone.setNational("2025550123"));
    act(() => result.current.phone.setCountry("US"));
    expect(result.current.phone.country).toBe("US");
    expect(sent).toHaveBeenLastCalledWith("+12025550123");
  });

  it("sends an empty value once the digits are gone", async () => {
    await loadLibphonenumber();
    const { result, sent } = held("+821012345678");
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    act(() => result.current.phone.setNational(""));
    expect(sent).toHaveBeenLastCalledWith("");
    expect(result.current.phone.national).toBe("");
  });

  it("lists only the countries that have a calling code", async () => {
    await loadLibphonenumber();
    const { result } = held("");
    await waitFor(() => expect(result.current.phone.options.length).toBeGreaterThan(0));
    expect(result.current.phone.options.every((option) => /^\d+$/.test(option.callingCode))).toBe(true);
    expect(result.current.phone.options.find((option) => option.code === "KR")?.callingCode).toBe("82");
  });

  it("starts from the country given where the value names none", async () => {
    await loadLibphonenumber();
    const { result, sent } = held("+99", "KR");
    // A value no country is read from leaves the country the field starts from.
    await waitFor(() => expect(result.current.phone.country).toBe("KR"));
    act(() => result.current.phone.setNational("01055500144"));
    expect(sent).toHaveBeenLastCalledWith("+821055500144");
  });
});
