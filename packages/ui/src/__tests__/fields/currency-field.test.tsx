// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

import { CurrencyField } from "../../fields/form/currency-field";

afterEach(cleanup);

describe("CurrencyField handleSelect", () => {
  it("keeps the chosen currency when it is pressed again", () => {
    const onChange = vi.fn();
    render(<CurrencyField label="Currency" value="KRW" onChange={onChange} />);
    fireEvent.click(screen.getByTestId("form-field-currency").querySelector("[role='combobox']")!);
    const input = screen.getAllByRole("combobox").find((e) => e.tagName === "INPUT")!;
    fireEvent.change(input, { target: { value: "KRW" } });
    fireEvent.click(screen.getAllByRole("option")[0]!);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });
});
