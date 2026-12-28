// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MultiSelectField } from "../../../fields/form/multi-select-field";

const OPTIONS = [
  { label: "안전 교육", value: "a" },
  { label: "링크로 보는 안전 교육", value: "b" },
  { label: "현장 안전 확인", value: "c" },
];

function Field() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <MultiSelectField label="교육" value={value} onChange={setValue} options={OPTIONS} />
      <output>{value.join(",")}</output>
    </>
  );
}

const box = () => screen.getByRole("combobox") as HTMLInputElement;
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const chosen = () => document.querySelector("output")?.textContent;

afterEach(cleanup);

/** The text typed to find an option is no part of the value. */
describe("the search text of a multi select", () => {
  it("leaves the box with the option it found, so the next search starts afresh", () => {
    render(<Field />);
    type("링크로");
    fireEvent.click(screen.getByRole("option", { name: "링크로 보는 안전 교육" }));
    expect(chosen()).toBe("b");
    expect(box().value).toBe("");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    type("현장");
    fireEvent.click(screen.getByRole("option", { name: "현장 안전 확인" }));
    expect(chosen()).toBe("b,c");
  });

  it("keeps the keys on the option that was chosen by them", () => {
    render(<Field />);
    type("현장");
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(chosen()).toBe("c");
    expect(document.getElementById(box().getAttribute("aria-activedescendant") ?? "")?.textContent).toBe("현장 안전 확인");
  });

  it.each<[string, () => void]>([
    ["leaving the field", () => fireEvent.blur(box())],
    ["Escape", () => fireEvent.keyDown(box(), { key: "Escape" })],
  ])("goes with the list on %s, since it reads as one more chosen value", (_way, leave) => {
    render(<Field />);
    type("방문객");
    leave();
    expect(box().value).toBe("");
    expect(box().getAttribute("aria-expanded")).toBe("false");
  });
});

describe("an option that says what choosing it means", () => {
  it("states it under its label in the list, and the chip carries the label alone", () => {
    render(<MultiSelectField label="역할" value={["host"]} onChange={() => {}} options={[{ label: "호스트", value: "host", description: "방문객을 초청하고 맞이합니다" }, { label: "직원", value: "staff" }]} />);
    expect(screen.queryByText("방문객을 초청하고 맞이합니다")).toBeNull();
    fireEvent.click(box());
    expect(screen.getAllByRole("option")[0]?.textContent).toBe("호스트방문객을 초청하고 맞이합니다");
    expect(screen.getAllByRole("option")[1]?.textContent).toBe("직원");
  });
});
