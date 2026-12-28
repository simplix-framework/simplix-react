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
function held(initial: string, defaultCountry?: string, countries?: readonly string[]) {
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
      countries,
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

  /** Types a text one character at a time, each one after what the field shows. */
  function type(phone: { current: { phone: { national: string; setNational: (text: string) => void } } }, text: string) {
    for (const key of text) act(() => phone.current.phone.setNational(phone.current.phone.national + key));
  }

  async function field(defaultCountry = "KR", countries?: readonly string[]) {
    await loadLibphonenumber();
    const rendered = held("", defaultCountry, countries);
    await waitFor(() => expect(rendered.result.current.phone.country).toBe(defaultCountry));
    await waitFor(() => expect(rendered.result.current.phone.options.length).toBeGreaterThan(0));
    return rendered;
  }

  it.each([
    ["+1 (415) 555-0132", "US", "(415) 555-0132", "+14155550132"],
    ["+82 10-5550-0166", "KR", "010-5550-0166", "+821055500166"],
    ["0082 10 5550 0166", "KR", "010-5550-0166", "+821055500166"],
    ["+44 (0)20 7946 0958", "GB", "020 7946 0958", "+442079460958"],
    ["＋８１　９０－１２３４－５６７８", "JP", "090-1234-5678", "+819012345678"],
    ["(+1) 415 555 0132 ext. 5", "US", "(415) 555-0132", "+14155550132"],
    ["Tel. +33 1 23 45 67 89", "FR", "01 23 45 67 89", "+33123456789"],
  ])("takes the country a pasted number names: %s", async (pasted, country, national, value) => {
    const { result, sent } = await field();
    act(() => result.current.phone.setNational(pasted));
    expect(result.current.phone.country).toBe(country);
    expect(result.current.phone.national).toBe(national);
    expect(sent).toHaveBeenLastCalledWith(value);
  });

  it("leaves a number typed after a plus as it is typed until it is one, and goes on in the country's form", async () => {
    const { result, sent } = await field();
    type(result, "+1 415 555 013");
    expect(result.current.phone.national).toBe("+1 415 555 013");
    expect(result.current.phone.country).toBe("KR");
    // What is not a number yet is sent with its own calling code, never under the country picked.
    expect(sent).toHaveBeenLastCalledWith("+1415555013");
    type(result, "2");
    expect(result.current.phone.national).toBe("(415) 555-0132");
    expect(result.current.phone.country).toBe("US");
    expect(sent).toHaveBeenLastCalledWith("+14155550132");
    // Another number typed after it stays under the country taken.
    act(() => result.current.phone.setNational(""));
    type(result, "4155550199");
    expect(sent).toHaveBeenLastCalledWith("+14155550199");
  });

  it("ends at the same number in every country, typed one digit at a time after a plus", async () => {
    const { default: examples } = await import("libphonenumber-js/mobile/examples");
    const lib = await loadLibphonenumber();
    const { result } = await field();
    const wrong: string[] = [];
    for (const { code, callingCode } of result.current.phone.options) {
      const number = lib.getExampleNumber(code as never, examples)?.number;
      if (!number) continue;
      act(() => result.current.phone.setNational(""));
      type(result, number);
      const { selected } = result.current.phone;
      if (result.current.value !== number || selected?.callingCode !== callingCode) wrong.push(`${code} ${number}: ${result.current.value} under ${selected?.code}`);
    }
    expect(wrong).toEqual([]);
  }, 60_000);

  it("keeps a number that names no country it can be written under, plus and all", async () => {
    const { result, sent } = await field();
    act(() => result.current.phone.setNational("+800 1234 5678"));
    expect(result.current.phone.national).toBe("+800 1234 5678");
    expect(result.current.phone.country).toBe("KR");
    expect(sent).toHaveBeenLastCalledWith("+80012345678");
  });

  it("keeps a number of a country the field does not offer as it was written, for its form to refuse", async () => {
    const { result, sent } = await field("KR", ["KR"]);
    expect(result.current.phone.options.map((option) => option.code)).toEqual(["KR"]);
    act(() => result.current.phone.setNational("+1 (415) 555-0132"));
    expect(result.current.phone.national).toBe("+1 (415) 555-0132");
    expect(result.current.phone.country).toBe("KR");
    expect(sent).toHaveBeenLastCalledWith("+14155550132");
    act(() => result.current.phone.setNational("+82 10-5550-0166"));
    expect(result.current.phone.national).toBe("010-5550-0166");
  });

  it("shows a value of a country it does not offer, or of none, with its calling code", async () => {
    await loadLibphonenumber();
    const foreign = held("+14155550132", "KR", ["KR"]);
    await waitFor(() => expect(foreign.result.current.phone.national).toBe("+1 415 555 0132"));
    expect(foreign.result.current.phone.country).toBe("KR");
    const unfinished = held("+1415555013", "KR");
    await waitFor(() => expect(unfinished.result.current.phone.national).toMatch(/^\+1 /));
    expect(held("+1", "KR").result.current.phone.national).toBe("+1");
  });

  it("drops the calling code of a number held after a plus when its country is picked", async () => {
    const { result, sent } = await field();
    act(() => result.current.phone.setNational("+1 415 555 013"));
    act(() => result.current.phone.setCountry("US"));
    expect(sent).toHaveBeenLastCalledWith("+1415555013");
    expect(result.current.phone.national.replace(/\D/g, "")).toBe("415555013");
  });
});
