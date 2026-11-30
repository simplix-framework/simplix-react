// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ComboboxField } from "../../../fields/form/combobox-field";

afterEach(cleanup);

const options = [{ label: "Main", value: "b-1" }];
const peek = (
  <button type="button" aria-label="Open Main">
    open
  </button>
);

describe("ComboboxField · a suffix that reads", () => {
  it("stays enabled while the field is disabled, and the field's own control is disabled", () => {
    render(<ComboboxField label="Building" value="b-1" onChange={() => {}} options={options} disabled suffixReads suffixControl={peek} />);
    expect(screen.getByRole("button", { name: "Open Main" }).matches(":disabled")).toBe(false);
    expect(screen.getByRole("combobox").matches(":disabled")).toBe(true);
  });

  it("is disabled with the field when it is not said to read", () => {
    render(<ComboboxField label="Building" value="b-1" onChange={() => {}} options={options} disabled suffixControl={peek} />);
    expect(screen.getByRole("button", { name: "Open Main" }).matches(":disabled")).toBe(true);
  });
});
