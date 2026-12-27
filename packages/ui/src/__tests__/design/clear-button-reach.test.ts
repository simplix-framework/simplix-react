import { describe, expect, it } from "vitest";

import { datePickerClearStyle } from "../../base/inputs/date-picker.style";
import { dateRangePickerClearStyle } from "../../base/inputs/date-range-picker.style";
import { fieldClearButtonStyle } from "../../fields/shared/field-parts.style";

// The glyph of a clear button is drawn small beside a value; a thumb that lands four pixels beside it opened the
// field's calendar instead. 24px is the least a pointer target has (WCAG 2.2, 2.5.8).
describe("what a press on a clear button reaches", () => {
  it.each([
    ["field", fieldClearButtonStyle],
    ["date", datePickerClearStyle],
    ["date range", dateRangePickerClearStyle],
  ])("goes past the drawn button on every side: %s", (_name, style) => {
    expect(style.base).toContain("before:absolute before:-inset-1 before:content-['']");
  });
});
