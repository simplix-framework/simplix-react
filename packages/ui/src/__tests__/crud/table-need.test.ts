// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { ASKED_COLUMN_ATTR, measureTableNeed, tableOverflows } from "../../crud/list/table-need";

/** jsdom lays nothing out: a container of `clientWidth` holding a table `tableWidth` wide. */
function containerOf(clientWidth: number, tableWidth: number | null): HTMLElement {
  const container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { value: clientWidth });
  if (tableWidth !== null) {
    const table = document.createElement("table");
    table.getBoundingClientRect = () => ({ width: tableWidth }) as DOMRect;
    container.append(table);
  }
  return container;
}

describe("measureTableNeed", () => {
  it("is the narrowest container the table fits when this one does not hold it", () => {
    expect(measureTableNeed(containerOf(700, 899.2), 700)).toBe(898.5);
  });

  it("remembers no more than the width the table was drawn in without scrolling", () => {
    // A table of 910 is drawn in a list of 909; beside a record the list learns what the table needs,
    // and once the record has closed, 909 has to be enough again.
    expect(tableOverflows(containerOf(909, 910))).toBe(false);
    expect(measureTableNeed(containerOf(480, 910), 480)).toBe(908.5);
  });

  it("holds a list the observer reports under the width the table was judged in", () => {
    // The list is 908.7 wide: the layout calls it 909, which a table of 910 fits, and the observer 908.7.
    const reported = 908.7;
    expect(measureTableNeed(containerOf(909, 910), reported)).toBeNull();
    expect(measureTableNeed(containerOf(461, 910), 460.5)!).toBeLessThanOrEqual(reported);
    // A table that does not fit still asks for more than the list it was drawn in.
    expect(measureTableNeed(containerOf(909, 911), reported)!).toBeGreaterThan(reported);
    expect(measureTableNeed(containerOf(909, 911), 909.4)!).toBeGreaterThan(909.4);
  });

  it("reads a table as wide as its container as fitting, however the two widths are rounded", () => {
    // The observer reports 1399.6, the layout rounds the container to 1400, the table spans 1399.6.
    expect(measureTableNeed(containerOf(1400, 1399.6), 1399.6)).toBeNull();
    expect(measureTableNeed(containerOf(1400, 1400.4), 1400.4)).toBeNull();
  });

  it("remembers nothing while the container is not as wide as the width reported", () => {
    // The pane grew to 1400 and the table spans it; the observer has yet to report it.
    expect(measureTableNeed(containerOf(1400, 1400), 700)).toBeNull();
    // The pane shrank under a table that needs 900; the columns drawn were chosen for 1400.
    expect(measureTableNeed(containerOf(700, 900), 1400)).toBeNull();
  });

  it("measures nothing before the observer has answered, and where no table is drawn", () => {
    expect(measureTableNeed(containerOf(700, 900), 0)).toBeNull();
    expect(measureTableNeed(containerOf(700, null), 700)).toBeNull();
    expect(measureTableNeed(null, 700)).toBeNull();
  });

  it("leaves out the columns the reader asked for, which the table scrolls sideways for", () => {
    const withAsked = (tableWidth: number, askedColumn: number) => {
      const container = containerOf(700, tableWidth);
      const head = document.createElement("th");
      head.setAttribute(ASKED_COLUMN_ATTR, "");
      head.getBoundingClientRect = () => ({ width: askedColumn }) as DOMRect;
      const row = document.createElement("tr");
      row.append(document.createElement("th"), head);
      const section = document.createElement("thead");
      section.append(row);
      container.querySelector("table")!.append(section);
      return container;
    };
    expect(measureTableNeed(withAsked(880, 180), 700)).toBeNull();
    expect(measureTableNeed(withAsked(990.4, 180), 700)).toBe(809.5);
  });
});

describe("tableOverflows", () => {
  it("tells a table wider than its container from one that spans it", () => {
    expect(tableOverflows(containerOf(700, 900))).toBe(true);
    expect(tableOverflows(containerOf(1400, 1399.6))).toBe(false);
    expect(tableOverflows(containerOf(1400, 1400.4))).toBe(false);
  });

  it("is false for a container that is not laid out or holds no table", () => {
    expect(tableOverflows(containerOf(0, 900))).toBe(false);
    expect(tableOverflows(containerOf(700, null))).toBe(false);
    expect(tableOverflows(null)).toBe(false);
  });
});
