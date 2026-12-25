import { describe, expect, it, vi } from "vitest";

import { nationalDigits, readCallingCode } from "../typed-phone-number";

/** A phone library that knows the numbers it is given as whole ones, and reads any other as unfinished. */
const library = (...whole: string[]) => ({
  parsePhoneNumberFromString: vi.fn((text: string) => {
    const number = text.replace(/[^\d+]/g, "");
    return { number, isValid: () => whole.includes(number) };
  }),
});

describe("readCallingCode", () => {
  it.each(["+1 (415) 555-0132", "001 415 555 0132", "Tel. +1 415-555-0132", "(+1) 415 555 0132", "＋１ ４１５ ５５５ ０１３２"])("reads %s with its calling code", (text) => {
    expect(readCallingCode(text, library("+14155550132"))).toEqual({
      typed: "+14155550132",
      whole: expect.objectContaining({ number: "+14155550132" }),
    });
  });

  it.each(["010-1234-5678", "(415) 555-0132", "1 415+555", "", "abc"])("answers null for %j, which holds no calling code", (text) => {
    expect(readCallingCode(text, library())).toBeNull();
  });

  it("gives what was written alone until it is a whole number", () => {
    expect(readCallingCode("+1 415 55", library("+14155550132"))).toEqual({ typed: "+141555", whole: undefined });
    expect(readCallingCode("+", library())).toEqual({ typed: "+", whole: undefined });
  });

  it("gives what was written alone while the library has not loaded, or cannot read it", () => {
    expect(readCallingCode("+1 415 555 0132", null)).toEqual({ typed: "+14155550132", whole: undefined });
    expect(readCallingCode("+1 415 555 0132", { parsePhoneNumberFromString: () => undefined })).toEqual({ typed: "+14155550132", whole: undefined });
  });

  it("hands the library the text as it is written, so a bracketed trunk zero is read as one", () => {
    const reader = library();
    readCallingCode("+44 (0)20 7946 0958", reader);
    expect(reader.parsePhoneNumberFromString).toHaveBeenCalledWith("+44 (0)20 7946 0958");
  });
});

describe("nationalDigits", () => {
  it("drops the calling code of the country itself and of no other", () => {
    expect(nationalDigits("+81 90-1234-5678", "81")).toBe("9012345678");
    expect(nationalDigits("0081 90-1234-5678", "81")).toBe("9012345678");
    expect(nationalDigits("+81 90-1234-5678", "82")).toBe("819012345678");
  });

  it("gives the digits of a text written without one", () => {
    expect(nationalDigits("010-1234-5678", "82")).toBe("01012345678");
    expect(nationalDigits("０９０", "81")).toBe("090");
    expect(nationalDigits("", "81")).toBe("");
  });
});
