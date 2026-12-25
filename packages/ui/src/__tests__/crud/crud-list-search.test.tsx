// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CrudList } from "../../crud/list/crud-list";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const box = () => screen.getByRole<HTMLInputElement>("searchbox");
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** A list that holds the search and a button that clears it, as the filter bar's does. */
function Held({ asked }: { asked: (text: string) => void }) {
  const [search, setSearch] = useState("");
  return (
    <>
      <CrudList.Search
        value={search}
        onChange={(text) => {
          asked(text);
          setSearch(text);
        }}
      />
      <button type="button" onClick={() => setSearch("")}>clear</button>
      <button type="button" onClick={() => setSearch("from a link")}>link</button>
    </>
  );
}

describe("CrudList.Search while it is typed in", () => {
  it("asks once for a word typed without a pause, and draws every letter at once", () => {
    const asked = vi.fn();
    render(<Held asked={asked} />);
    for (const text of ["c", "ca", "car"]) {
      type(text);
      expect(box().value).toBe(text);
      wait(120);
    }
    expect(asked).not.toHaveBeenCalled();
    wait(300);
    expect(asked.mock.calls).toEqual([["car"]]);
    expect(box().value).toBe("car");
  });

  it("asks at once on Enter, and not a second time when the pause ends or the field is left", () => {
    const asked = vi.fn();
    render(<Held asked={asked} />);
    type("carter");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(asked.mock.calls).toEqual([["carter"]]);
    wait(1000);
    fireEvent.blur(box());
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("asks when the field is left and when it is emptied, with no pause", () => {
    const asked = vi.fn();
    render(<Held asked={asked} />);
    type("car");
    fireEvent.blur(box());
    type("");
    expect(asked.mock.calls).toEqual([["car"], [""]]);
  });

  it("asks for a word whose last syllable is still being composed", () => {
    const asked = vi.fn();
    render(<Held asked={asked} />);
    fireEvent.compositionStart(box());
    fireEvent.change(box(), { target: { value: "김민준" }, isComposing: true });
    wait(300);
    expect(asked.mock.calls).toEqual([["김민준"]]);
  });

  it("gives way to a search somebody else changed, and drops what was not handed over yet", () => {
    const asked = vi.fn();
    render(<Held asked={asked} />);
    type("car");
    wait(300);
    type("cart");
    fireEvent.click(screen.getByText("clear"));
    expect(box().value).toBe("");
    wait(1000);
    expect(asked.mock.calls).toEqual([["car"]]);
    fireEvent.click(screen.getByText("link"));
    expect(box().value).toBe("from a link");
  });

  it("keeps what is typed while the text handed over before it comes back", () => {
    const asked = vi.fn();
    const { rerender } = render(<CrudList.Search value="" onChange={asked} />);
    type("car");
    wait(300);
    type("cart");
    rerender(<CrudList.Search value="car" onChange={asked} />);
    expect(box().value).toBe("cart");
    wait(300);
    expect(asked.mock.calls).toEqual([["car"], ["cart"]]);
  });
});
