// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@simplix-react/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: "en", exists: () => true }),
  useLocale: () => "en",
}));

let width = 1200;
vi.mock("../../crud/list/use-container-width", () => ({ useContainerWidth: () => width }));

import { CrudList } from "../../crud/list/crud-list";

interface Row {
  readonly name: string;
  readonly sent: string;
  readonly expires: string;
}

const data: Row[] = [{ name: "Alice", sent: "09:00", expires: "18:00" }];

/** A list whose expiry is stated under the time it was sent while the list is narrower than 440px. */
function drawnAt(at: number, expiry: { readonly foldsInto?: string | ((row: Row) => string | undefined) } = { foldsInto: "sent" }) {
  width = at;
  const { container } = render(
    <CrudList>
      <CrudList.Table data={data}>
        <CrudList.Column field="name" header="Name" />
        <CrudList.Column field="sent" header="Sent" />
        <CrudList.Column<Row> field="expires" header="Expires" minTableWidth={440} {...expiry}>
          {({ value }) => <b>{String(value)}</b>}
        </CrudList.Column>
      </CrudList.Table>
    </CrudList>,
  );
  const text = (selector: string) => [...container.querySelectorAll(selector)].map((cell) => cell.textContent);
  return { heads: text("thead th"), cells: text("tbody td"), folded: text("[data-part=crud-list-folded]") };
}

afterEach(cleanup);

describe("a column a narrow list states inside another", () => {
  it("stands under the other's value with its label, drawn as it draws itself", () => {
    expect(drawnAt(400)).toEqual({ heads: ["Name", "Sent"], cells: ["Alice", "09:00Expires 18:00"], folded: ["Expires 18:00"] });
  });

  it("is a column of its own where the list has the room, and in one not measured yet", () => {
    expect(drawnAt(440)).toEqual({ heads: ["Name", "Sent", "Expires"], cells: ["Alice", "09:00", "18:00"], folded: [] });
    cleanup();
    expect(drawnAt(0).folded).toEqual([]);
  });

  it("states nothing for a row that has nothing to state", () => {
    expect(drawnAt(400, { foldsInto: (row) => (row.expires === "18:00" ? undefined : "sent") }).folded).toEqual([]);
    cleanup();
    expect(drawnAt(400, { foldsInto: () => "sent" }).folded).toEqual(["Expires 18:00"]);
  });

  it("draws the label and the value as two parts, so the value takes the next line whole and is not cut", () => {
    drawnAt(400);
    const parts = [...document.querySelectorAll("[data-part=crud-list-folded] > [data-part=crud-list-folded-text]")];
    expect(parts.map((part) => part.textContent)).toEqual(["Expires", "18:00"]);
  });

  it("leaves the narrow list whole where it names no column to stand in", () => {
    expect(drawnAt(400, {})).toEqual({ heads: ["Name", "Sent"], cells: ["Alice", "09:00"], folded: [] });
  });
});
