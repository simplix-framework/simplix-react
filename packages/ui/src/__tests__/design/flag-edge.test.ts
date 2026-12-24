import { describe, expect, it } from "vitest";

import { crudCountryFlagStyle } from "../../crud/filters/country-form-field.style";
import { cellFlagStyle } from "../../crud/list/cells.style";
import { fieldFlagStyle } from "../../fields/shared/field-parts.style";

// A flag with a white field on a white ground is seen as its mark alone: Japan's is a red dot, which
// reads as an unread mark beside a phone number.
describe("a country's flag", () => {
  it.each([
    ["a list cell", cellFlagStyle.base],
    ["a field and a detail", fieldFlagStyle.base],
  ])("has a hairline around it in %s", (_place, classes) => {
    expect(classes.split(" ")).toEqual(expect.arrayContaining(["ring-1", "ring-border"]));
  });

  it("has a hairline around it in a country filter's options", () => {
    expect(crudCountryFlagStyle.base.split(" ")).toEqual(expect.arrayContaining(["[&>*]:ring-1", "[&>*]:ring-border"]));
  });
});
