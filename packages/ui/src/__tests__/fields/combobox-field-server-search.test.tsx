// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ComboboxField } from "../../fields/form/combobox-field";

afterEach(cleanup);

describe("ComboboxField — serverSearch prop", () => {
  const options = [
    { label: "Alpha", value: "alpha" },
    { label: "Beta", value: "beta" },
  ];

  // C1: prop accepted by interface without error
  it("renders with serverSearch=true without error", () => {
    render(
      <ComboboxField
        label="Test"
        value={null}
        onChange={() => {}}
        options={options}
        serverSearch
      />,
    );
  });

  // C2: server mode bypasses local filter
  it("skips local filtering when serverSearch=true", () => {
    const onSearch = vi.fn();
    render(
      <ComboboxField
        label="Test"
        value={null}
        onChange={() => {}}
        options={options}
        onSearch={onSearch}
        serverSearch
      />,
    );
    const trigger = screen.getByTestId("form-field-test").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const searchInput = screen.getByRole("combobox");
    // Type "alp" — normally only "Alpha" would pass local filter
    fireEvent.change(searchInput, { target: { value: "alp" } });
    // All options should still be visible (server mode bypasses local filter)
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(opts).toHaveLength(2);
  });

  // C3: clear calls onSearch("") in server mode
  it("calls onSearch with empty string on clear when serverSearch=true", () => {
    const onSearch = vi.fn();
    const onChange = vi.fn();
    render(
      <ComboboxField
        label="Test"
        value="alpha"
        onChange={onChange}
        options={options}
        onSearch={onSearch}
        serverSearch
      />,
    );
    const clearBtn = screen.getByRole("button", { name: "field.clearSelection" });
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith(null);
    expect(onSearch).toHaveBeenCalledWith("");
  });

  describe("the name of the chosen value on the trigger", () => {
    const field = (value: string | null, rows: { label: string; value: string }[]) => (
      <ComboboxField label="Test" value={value} onChange={() => {}} options={rows} onSearch={() => {}} serverSearch placeholder="Pick one" />
    );
    const trigger = () => screen.getByTestId("form-field-test").querySelector('[role="combobox"]')?.textContent;

    it("stands while a search answers without it", () => {
      const { rerender } = render(field("alpha", options));
      rerender(field("alpha", [options[1]!]));
      expect(trigger()).toBe("Alpha");
      rerender(field("alpha", []));
      expect(trigger()).toBe("Alpha");
    });

    it("takes the list's own words as soon as the list holds the value again", () => {
      const { rerender } = render(field("alpha", options));
      rerender(field("alpha", []));
      rerender(field("alpha", [{ label: "알파", value: "alpha" }]));
      expect(trigger()).toBe("알파");
      rerender(field("alpha", []));
      expect(trigger()).toBe("알파");
    });

    it("follows a value changed from outside, and never names the one before it", () => {
      const { rerender } = render(field("alpha", options));
      rerender(field("beta", [options[1]!]));
      expect(trigger()).toBe("Beta");
      rerender(field("alpha", [options[1]!]));
      expect(trigger()).toBe("");
    });

    it("goes with the value, and does not come back with it", () => {
      const { rerender } = render(field("alpha", options));
      rerender(field(null, []));
      expect(trigger()).toBe("Pick one");
      rerender(field("alpha", []));
      expect(trigger()).toBe("");
    });
  });

  // A name typed and entered at once picked the first row of the list that stood before the answer.
  describe("Enter ahead of the answer", () => {
    const gamma = { label: "Gamma", value: "gamma" };
    const onChange = vi.fn();
    const field = (rows: { label: string; value: string }[], more: { loading?: boolean; value?: string; picked?: string[] } = {}) => (
      <ComboboxField label="Test" value={more.value ?? null} onChange={onChange} options={rows} onSearch={() => {}} loading={more.loading} picked={more.picked} serverSearch />
    );
    const open = () => fireEvent.click(screen.getByTestId("form-field-test").querySelector("span[class]")!);
    const box = () => screen.getByRole("combobox");
    const type = (value: string) => fireEvent.change(box(), { target: { value } });
    const enter = () => fireEvent.keyDown(box(), { key: "Enter" });
    afterEach(() => onChange.mockClear());

    it("picks nothing of the rows that stand, and the one row the answer holds", () => {
      const { rerender } = render(field(options));
      open();
      type("gam");
      enter();
      expect(onChange).not.toHaveBeenCalled();
      rerender(field(options, { loading: true }));
      expect(onChange).not.toHaveBeenCalled();
      rerender(field([gamma]));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith("gamma");
    });

    it("leaves an answer of several rows, or of none, to the reader", () => {
      const { rerender } = render(field(options));
      open();
      type("a");
      enter();
      rerender(field([gamma, options[0]!]));
      expect(onChange).not.toHaveBeenCalled();
      enter();
      expect(onChange).toHaveBeenCalledWith("gamma");
      cleanup();
      onChange.mockClear();
      const none = render(field(options));
      open();
      type("zzz");
      enter();
      none.rerender(field([]));
      expect(onChange).not.toHaveBeenCalled();
    });

    it("forgets the press once the reader types on, moves in the list or closes it", () => {
      const { rerender } = render(field(options));
      open();
      type("gam");
      enter();
      type("gamm");
      rerender(field([gamma]));
      expect(onChange).not.toHaveBeenCalled();
      type("gamma");
      enter();
      fireEvent.keyDown(box(), { key: "ArrowDown" });
      rerender(field([{ ...gamma }]));
      expect(onChange).not.toHaveBeenCalled();
    });

    it("takes a row again once the text is what the rows answered", () => {
      render(field(options));
      open();
      type("x");
      type(" ");
      enter();
      expect(onChange).toHaveBeenCalledWith("alpha");
    });

    it("waits as long as the caller says that it is asking, whatever array it hands meanwhile", () => {
      const { rerender } = render(field(options));
      open();
      type("gam");
      rerender(field([...options], { loading: true }));
      enter();
      rerender(field([...options], { loading: true }));
      expect(onChange).not.toHaveBeenCalled();
      rerender(field([gamma]));
      expect(onChange).toHaveBeenCalledWith("gamma");
    });

    it("tells the caller that the search is empty again once a row was picked", () => {
      const onSearch = vi.fn();
      render(<ComboboxField label="Test" value={null} onChange={onChange} options={options} onSearch={onSearch} serverSearch />);
      open();
      type("be");
      type("");
      enter();
      expect(onSearch.mock.calls).toEqual([["be"], [""]]);
      open();
      type("be");
      fireEvent.click(screen.getByRole("option", { name: "Beta" }));
      expect(onSearch.mock.calls.slice(2)).toEqual([["be"], [""]]);
    });

    it("takes nothing off a field that collects several", () => {
      const { rerender } = render(field(options, { picked: ["gamma"] }));
      open();
      type("gam");
      enter();
      rerender(field([gamma], { picked: ["gamma"] }));
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  // C4a: backward compat — local filter still works without serverSearch
  it("still applies local filtering when serverSearch is not set", () => {
    render(
      <ComboboxField
        label="Test"
        value={null}
        onChange={() => {}}
        options={options}
      />,
    );
    const trigger = screen.getByTestId("form-field-test").querySelector("span[class]")!;
    fireEvent.click(trigger);
    const searchInput = screen.getByRole("combobox");
    fireEvent.change(searchInput, { target: { value: "alp" } });
    const opts = within(screen.getByRole("listbox")).getAllByRole("option");
    // Only "Alpha" should pass local filter
    expect(opts).toHaveLength(1);
    expect(opts[0].textContent).toContain("Alpha");
  });

  // C4b: backward compat — onSearch NOT called on clear without serverSearch
  it("does not call onSearch on clear when serverSearch is not set", () => {
    const onSearch = vi.fn();
    const onChange = vi.fn();
    render(
      <ComboboxField
        label="Test"
        value="alpha"
        onChange={onChange}
        options={options}
        onSearch={onSearch}
      />,
    );
    const clearBtn = screen.getByRole("button", { name: "field.clearSelection" });
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith(null);
    expect(onSearch).not.toHaveBeenCalled();
  });
});

describe("ComboboxField over a list that was not read", () => {
  const field = (props: Partial<Parameters<typeof ComboboxField>[0]>) => <ComboboxField label="Visit type" value={null} onChange={() => {}} options={[]} serverSearch onSearch={() => {}} {...props} />;

  it("says under the field that this account may not read it, and opens no search", () => {
    render(field({ unread: "denied" }));
    expect(screen.getByText("field.optionsDenied")).toBeDefined();
    const trigger = screen.getByRole("combobox") as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);
    fireEvent.click(trigger);
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("gives the form's own error before that sentence", () => {
    render(field({ unread: "denied", error: "Pick a type" }));
    expect(screen.getByText("Pick a type")).toBeDefined();
    expect(screen.queryByText("field.optionsDenied")).toBeNull();
  });

  it("says in the open list that the read failed, never that nothing was found, and asks again", () => {
    const onRetry = vi.fn();
    render(field({ unread: "failed", onRetry }));
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("alert").textContent).toContain("field.optionsFailed");
    expect(screen.queryByText("field.noResults")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
