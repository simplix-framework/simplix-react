// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "en",
    exists: () => false,
  }),
}));

import { TimePicker, type TimeValue } from "../../base/inputs/time-picker";

afterEach(cleanup);

/** The option list carries the same aria-label as the spinner input; pick the div. */
function getColumn(label: string): HTMLElement {
  const column = screen
    .getAllByLabelText(label)
    .find((el) => el.tagName === "DIV");
  expect(column).toBeDefined();
  return column as HTMLElement;
}

/** Whether the option list of the field is drawn. */
const columnStands = (label: string) => screen.getAllByLabelText(label).some((el) => el.tagName === "DIV");

/** Press a time input so its option list drops open, then return the list. */
function openColumn(label: string): HTMLElement {
  fireEvent.click(screen.getByRole("textbox", { name: label }));
  return getColumn(label);
}

describe("TimePicker", () => {
  it("renders hour/minute inputs and meridiem toggle", () => {
    render(<TimePicker value={{ hours: 15, minutes: 5 }} onChange={vi.fn()} />);

    expect((screen.getByRole("textbox", { name: "date.hour" }) as HTMLInputElement).value).toBe("03");
    expect((screen.getByRole("textbox", { name: "date.minute" }) as HTMLInputElement).value).toBe("05");
    expect(screen.getByRole("button", { name: "date.pm" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("stands empty without a value: no digits, neither half of the day marked", () => {
    for (const none of [undefined, null]) {
      render(<TimePicker value={none} onChange={vi.fn()} />);
      expect((screen.getByRole("textbox", { name: "date.hour" }) as HTMLInputElement).value).toBe("");
      expect((screen.getByRole("textbox", { name: "date.minute" }) as HTMLInputElement).value).toBe("");
      expect(screen.getByRole("button", { name: "date.am" }).getAttribute("aria-pressed")).toBe("false");
      expect(screen.getByRole("button", { name: "date.pm" }).getAttribute("aria-pressed")).toBe("false");
      cleanup();
    }
  });

  it("emits the new time when typing", () => {
    const onChange = vi.fn();
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} hour12={false} />);
    fireEvent.change(screen.getByRole("textbox", { name: "date.hour" }), {
      target: { value: "14" },
    });
    expect(onChange).toHaveBeenCalledWith({ hours: 14, minutes: 30 });
  });

  describe("the hour typed on a 12-hour clock", () => {
    /** A control that keeps what it commits, as a form does. */
    function Held({ start, onChange }: { start: TimeValue | null; onChange: (value: TimeValue) => void }) {
      const [value, setValue] = useState(start);
      return <TimePicker value={value} onChange={(next) => { setValue(next); onChange(next); }} />;
    }
    const hourBox = () => screen.getByRole("textbox", { name: "date.hour" }) as HTMLInputElement;
    /** Types digit by digit, since the first one commits an hour of its own on the way. */
    const typeHour = (start: TimeValue | null, digits: string) => {
      const onChange = vi.fn();
      render(<Held start={start} onChange={onChange} />);
      fireEvent.focus(hourBox());
      fireEvent.change(hourBox(), { target: { value: digits[0] } });
      if (digits[1] !== undefined) fireEvent.change(hourBox(), { target: { value: hourBox().value + digits[1] } });
      return onChange;
    };
    const pressed = () => screen.getByRole("button", { name: "date.pm" }).getAttribute("aria-pressed") === "true";

    it("reads 13 to 23 as that hour of the afternoon, whatever half stands beside it", () => {
      expect(typeHour(null, "14")).toHaveBeenLastCalledWith({ hours: 14, minutes: 0 });
      expect([hourBox().value, pressed()]).toEqual(["02", true]);
      cleanup();
      expect(typeHour({ hours: 9, minutes: 30 }, "23")).toHaveBeenLastCalledWith({ hours: 23, minutes: 30 });
    });

    it("reads 12 as noon while nobody chose a half, and by the half once one was", () => {
      expect(typeHour(null, "12")).toHaveBeenLastCalledWith({ hours: 12, minutes: 0 });
      cleanup();
      expect(typeHour({ hours: 9, minutes: 0 }, "12")).toHaveBeenLastCalledWith({ hours: 0, minutes: 0 });
      cleanup();
      expect(typeHour({ hours: 15, minutes: 0 }, "12")).toHaveBeenLastCalledWith({ hours: 12, minutes: 0 });
    });

    it("reads 0 as midnight once the box is left, and 09 as nine", () => {
      const midnight = typeHour({ hours: 15, minutes: 0 }, "0");
      expect(midnight).not.toHaveBeenCalled();
      fireEvent.blur(hourBox());
      expect(midnight).toHaveBeenLastCalledWith({ hours: 0, minutes: 0 });
      cleanup();
      expect(typeHour(null, "09")).toHaveBeenLastCalledWith({ hours: 9, minutes: 0 });
    });

    it("takes no number a clock does not show, and says so until the next one it reads", () => {
      const onChange = typeHour(null, "27");
      expect(onChange).toHaveBeenLastCalledWith({ hours: 2, minutes: 0 });
      expect(hourBox().value).toBe("2");
      expect(screen.getByRole("status").textContent).toBe("date.hourUnreadable");
      expect(hourBox().getAttribute("aria-describedby")).toBe(screen.getByRole("status").id);
      fireEvent.change(hourBox(), { target: { value: "21" } });
      expect(screen.getByRole("status").textContent).toBe("");

      fireEvent.change(screen.getByRole("textbox", { name: "date.minute" }), { target: { value: "75" } });
      expect(screen.getByRole("status").textContent).toBe("date.minuteUnreadable");
      expect(onChange).toHaveBeenLastCalledWith({ hours: 21, minutes: 0 });
    });
  });

  it("settles an empty control on the zero-filled time at the first step, then steps", () => {
    const onChange = vi.fn();
    const { rerender } = render(<TimePicker value={undefined} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "date.hour +" }));
    // An empty box reads as 12 AM: the first press settles there instead of handing back 1 AM.
    expect(onChange).toHaveBeenLastCalledWith({ hours: 0, minutes: 0 });
    rerender(<TimePicker value={{ hours: 0, minutes: 0 }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "date.hour +" }));
    expect(onChange).toHaveBeenLastCalledWith({ hours: 1, minutes: 0 });
  });

  it.each([
    ["-", { hours: 12, minutes: 15 }, 11],
    ["+", { hours: 11, minutes: 15 }, 12],
    ["+", { hours: 23, minutes: 15 }, 0],
    ["-", { hours: 0, minutes: 15 }, 23],
  ] as const)("steps the hour by the clock over noon and midnight: %s from %o", (sign, value, hours) => {
    const onChange = vi.fn();
    render(<TimePicker value={value} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: `date.hour ${sign}` }));
    expect(onChange).toHaveBeenLastCalledWith({ hours, minutes: 15 });
  });

  it("commits a whole time from the first action on an empty control", () => {
    const typed = vi.fn();
    render(<TimePicker value={null} onChange={typed} hour12={false} />);
    fireEvent.change(screen.getByRole("textbox", { name: "date.hour" }), { target: { value: "14" } });
    expect(typed).toHaveBeenLastCalledWith({ hours: 14, minutes: 0 });
    cleanup();

    const minute = vi.fn();
    render(<TimePicker value={null} onChange={minute} hour12={false} />);
    fireEvent.change(screen.getByRole("textbox", { name: "date.minute" }), { target: { value: "30" } });
    expect(minute).toHaveBeenLastCalledWith({ hours: 0, minutes: 30 });
    cleanup();

    const half = vi.fn();
    render(<TimePicker value={null} onChange={half} />);
    fireEvent.click(screen.getByRole("button", { name: "date.pm" }));
    expect(half).toHaveBeenLastCalledWith({ hours: 12, minutes: 0 });
  });

  it("fills its column with no width of its own, and takes the caller's width", () => {
    const { container } = render(<TimePicker value={{ hours: 9, minutes: 0 }} onChange={vi.fn()} />);
    const own = (container.firstElementChild as HTMLElement).className.split(/\s+/);
    expect(own).not.toContain("w-max");
    expect(own).not.toContain("min-w-48");
    expect(own).not.toContain("shrink-0");
    cleanup();
    const given = render(<TimePicker value={{ hours: 9, minutes: 0 }} onChange={vi.fn()} className="w-full" />);
    const set = (given.container.firstElementChild as HTMLElement).className.split(/\s+/);
    expect(set).toContain("w-full");
    expect(set).not.toContain("w-max");
  });

  it("closes the open list on Escape and withholds the dismissal of what surrounds it", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} hour12={false} />);
    openColumn("date.hour");
    // dispatchEvent answers false when the event was default-prevented.
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
    expect(screen.getAllByLabelText("date.hour").find((el) => el.tagName === "DIV")).toBeUndefined();
    // With no list open the key is left to whatever surrounds the control.
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
  });

  describe("what opens the option list", () => {
    const hourBox = () => screen.getByRole<HTMLInputElement>("textbox", { name: "date.hour" });
    const minuteBox = () => screen.getByRole<HTMLInputElement>("textbox", { name: "date.minute" });

    it("is not the focus alone, which a form gives a refused field", () => {
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
      act(() => hourBox().focus());
      expect(columnStands("date.hour")).toBe(false);
      act(() => minuteBox().focus());
      expect(columnStands("date.minute")).toBe(false);
    });

    it("is a press on the box, and again after Escape closed the list", () => {
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
      act(() => hourBox().focus());
      fireEvent.click(hourBox());
      expect(columnStands("date.hour")).toBe(true);
      fireEvent.keyDown(document.body, { key: "Escape" });
      expect(columnStands("date.hour")).toBe(false);
      fireEvent.click(hourBox());
      expect(columnStands("date.hour")).toBe(true);
    });

    it("is typing", () => {
      const onChange = vi.fn();
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} hour12={false} />);
      act(() => hourBox().focus());
      fireEvent.change(hourBox(), { target: { value: "14" } });
      expect(columnStands("date.hour")).toBe(true);
      expect(onChange).toHaveBeenLastCalledWith({ hours: 14, minutes: 30 });
    });

    it("is an arrow key, which steps the time as before", () => {
      const onChange = vi.fn();
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} hour12={false} />);
      act(() => hourBox().focus());
      fireEvent.keyDown(hourBox(), { key: "ArrowDown" });
      expect(columnStands("date.hour")).toBe(true);
      expect(onChange).toHaveBeenLastCalledWith({ hours: 9, minutes: 30 });
    });

    it("is Alt+ArrowDown, which leaves the time as it is", () => {
      const onChange = vi.fn();
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} />);
      act(() => minuteBox().focus());
      fireEvent.keyDown(minuteBox(), { key: "ArrowDown", altKey: true });
      expect(columnStands("date.minute")).toBe(true);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("closes the hour list as the focus goes on to the minutes, and opens no other", () => {
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
      act(() => hourBox().focus());
      fireEvent.click(hourBox());
      act(() => minuteBox().focus());
      expect(columnStands("date.hour")).toBe(false);
      expect(columnStands("date.minute")).toBe(false);
    });

    it("closes with a window that loses the focus after the press that opened it", () => {
      render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
      fireEvent.pointerDown(hourBox());
      act(() => hourBox().focus());
      fireEvent.pointerUp(hourBox());
      fireEvent.click(hourBox());
      expect(columnStands("date.hour")).toBe(true);
      fireEvent.blur(hourBox());
      expect(columnStands("date.hour")).toBe(false);
    });
  });

  it("opens the option list on a press and commits a click", () => {
    const onChange = vi.fn();
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} />);

    fireEvent.click(within(openColumn("date.hour")).getByText("date.pm 03"));
    expect(onChange).toHaveBeenCalledWith({ hours: 15, minutes: 30 });

    fireEvent.click(within(openColumn("date.minute")).getByText("45"));
    expect(onChange).toHaveBeenCalledWith({ hours: 10, minutes: 45 });
  });

  it("keeps the option list out of the Tab order, so Tab from the minutes goes on to the next field", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} hour12={false} />);
    const options = within(openColumn("date.minute")).getAllByRole("button");
    expect(options.every((option) => option.tabIndex === -1)).toBe(true);
    // The box the options scroll in as well: a browser gives a scrolling box a Tab stop of its own.
    expect(options[0]!.parentElement!.getAttribute("tabindex")).toBe("-1");
  });

  it("switches meridiem with the toggle", () => {
    const onChange = vi.fn();
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "date.pm" }));
    expect(onChange).toHaveBeenCalledWith({ hours: 22, minutes: 30 });
  });

  it("hides the meridiem toggle in 24-hour mode", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} hour12={false} />);
    expect(screen.queryByRole("button", { name: "date.am" })).toBeNull();
  });

  it("respects minuteStep in the option list", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} minuteStep={15} />);
    const minuteButtons = within(openColumn("date.minute")).getAllByRole("button");
    expect(minuteButtons.map((b) => b.textContent)).toEqual(["00", "15", "30", "45"]);
  });

  it("disables out-of-range options and clamps commits", () => {
    const onChange = vi.fn();
    render(
      <TimePicker
        value={{ hours: 12, minutes: 0 }}
        onChange={onChange}
        hour12={false}
        minTime={{ hours: 9, minutes: 30 }}
        maxTime={{ hours: 18, minutes: 15 }}
      />,
    );

    const hourColumn = openColumn("date.hour");
    expect((within(hourColumn).getByText("08") as HTMLButtonElement).disabled).toBe(true);
    expect((within(hourColumn).getByText("09") as HTMLButtonElement).disabled).toBe(false);
    expect((within(hourColumn).getByText("19") as HTMLButtonElement).disabled).toBe(true);

    // Typing an out-of-range hour clamps to the bound
    fireEvent.change(screen.getByRole("textbox", { name: "date.hour" }), {
      target: { value: "20" },
    });
    expect(onChange).toHaveBeenCalledWith({ hours: 18, minutes: 15 });
  });

  it("supports disabled state", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} disabled />);
    expect((screen.getByRole("textbox", { name: "date.hour" }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("textbox", { name: "date.minute" }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "date.am" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "date.hour +" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("stays open when a pointer interaction inside blurs the input (scrollbar drag)", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
    const column = openColumn("date.hour");

    // Dragging the list's scrollbar: pointer goes down inside the wrapper,
    // which blurs the input with no related target
    fireEvent.pointerDown(column);
    fireEvent.blur(screen.getByRole("textbox", { name: "date.hour" }));

    expect(getColumn("date.hour")).toBeDefined();
  });

  it("stays open when a scrollbar mousedown (no pointer event) blurs the input", () => {
    render(<TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />);
    const column = openColumn("date.hour");

    // Chrome fires only mousedown (no pointerdown) for native scrollbar grabs
    fireEvent.mouseDown(column);
    fireEvent.blur(screen.getByRole("textbox", { name: "date.hour" }));

    expect(getColumn("date.hour")).toBeDefined();
  });

  it("closes on pointer down outside", () => {
    render(
      <div>
        <TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />
        <span data-testid="outside">out</span>
      </div>,
    );
    openColumn("date.hour");
    fireEvent.pointerDown(screen.getByTestId("outside"));
    expect(screen.getAllByLabelText("date.hour").every((el) => el.tagName !== "DIV")).toBe(true);
  });

  it("closes the option list when focus leaves", () => {
    render(
      <div>
        <TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />
        <button type="button">outside</button>
      </div>,
    );
    act(() => screen.getByRole("textbox", { name: "date.hour" }).focus());
    openColumn("date.hour");
    act(() => screen.getByRole("button", { name: "outside" }).focus());
    expect(columnStands("date.hour")).toBe(false);
  });

  // A dialog takes the focus to itself when something in it is removed while the document has no
  // focused element, which is the moment between a blur and the focus that follows it (F-C-210).
  it("removes nothing before the next field has the focus", async () => {
    render(
      <div data-testid="form">
        <TimePicker value={{ hours: 10, minutes: 30 }} onChange={vi.fn()} />
        <button type="button">outside</button>
      </div>,
    );
    act(() => screen.getByRole("textbox", { name: "date.minute" }).focus());
    // The line that says the digits were not taken stands as well.
    fireEvent.change(screen.getByRole("textbox", { name: "date.minute" }), { target: { value: "75" } });
    const line = screen.getByRole("status");
    expect(line.textContent).not.toBe("");

    let standing: { list: boolean; line: string | null } | undefined;
    const outside = screen.getByRole("button", { name: "outside" });
    screen.getByTestId("form").addEventListener("focusout", () => {
      queueMicrotask(() => {
        standing ??= { list: columnStands("date.minute"), line: line.textContent };
      });
    });
    fireEvent.blur(screen.getByRole("textbox", { name: "date.minute" }), { relatedTarget: outside });
    await Promise.resolve();
    expect(standing).toEqual({ list: true, line: "date.minuteUnreadable" });

    act(() => outside.focus());
    expect(columnStands("date.minute")).toBe(false);
    expect(line.textContent).toBe("");
  });
});
