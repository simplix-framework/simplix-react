// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useLocale: () => "en",
}));

import { loadLibphonenumber } from "../../utils/use-libphonenumber";
import { usePhoneText } from "../../utils/use-phone-text";

afterEach(() => cleanup());

describe("usePhoneText", () => {
  it("writes a stored number in its country's national convention", async () => {
    await loadLibphonenumber();
    const { result } = renderHook(() => usePhoneText());
    await waitFor(() => expect(result.current("+821055557777")).toBe("010-5555-7777"));
    expect(result.current("+12025550101")).toBe("(202) 555-0101");
  });

  it("leaves a value it cannot read as it stands, and writes nothing for none", async () => {
    await loadLibphonenumber();
    const { result } = renderHook(() => usePhoneText());
    await waitFor(() => expect(result.current("+821055557777")).toBe("010-5555-7777"));
    expect(result.current("내선 204")).toBe("내선 204");
    expect(result.current("")).toBe("");
    expect(result.current(null)).toBe("");
    expect(result.current(undefined)).toBe("");
  });
});
