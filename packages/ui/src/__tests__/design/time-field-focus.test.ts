import { describe, expect, it } from "vitest";

import { numberInputStyle } from "../../base/inputs/number-input.style";
import { timeSelectRowStyle } from "../../base/inputs/time-picker.style";
import { formSlots } from "../../design/clarity/form";

/** What of a class list draws the focus or a refused value. */
const states = (classes: string | undefined) => (classes ?? "").split(/\s+/).filter((one) => /^(?:focus-within:|has-\[\[aria-invalid)/.test(one)).sort();

// The hour and the minute carry no ring of their own, so the box around them is where a reader sees the keyboard.
describe("the box of the hour and the minute", () => {
  it("draws the focus and a refused value as the number input does", () => {
    expect(states(timeSelectRowStyle.base)).toContain("focus-within:shadow-[var(--focus-halo)]");
    expect(states(timeSelectRowStyle.base)).toEqual(states(numberInputStyle.base));
  });

  it("draws them so in clarity too", () => {
    expect(states(formSlots["time-select-row"])).toEqual(states(formSlots["number-input"]));
  });
});
