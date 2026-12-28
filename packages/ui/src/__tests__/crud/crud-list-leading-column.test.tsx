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
import { leadingFirst } from "../../crud/list/leading-columns";

interface Row {
  readonly status: string;
  readonly name: string;
  readonly email: string;
}

const data: Row[] = [{ status: "ACTIVE", name: "Alice", email: "alice@example.test" }];

/** A list that leads with its state, whose name comes first below 440px. */
const list = () => (
  <CrudList>
    <CrudList.Table data={data}>
      <CrudList.Column field="status" header="Status" />
      <CrudList.Column field="name" header="Name" leadsBelow={440} />
      <CrudList.Column field="email" header="Email" minTableWidth={300} />
    </CrudList.Table>
  </CrudList>
);

function drawnAt(at: number): { readonly heads: (string | null)[]; readonly cells: (string | null)[] } {
  width = at;
  const { container } = render(list());
  const text = (selector: string) => [...container.querySelectorAll(selector)].map((cell) => cell.textContent);
  return { heads: text("thead th"), cells: text("tbody td") };
}

afterEach(cleanup);

describe("a column that leads a narrow list", () => {
  it("is drawn first, its cells with it, while the list is narrower than its width", () => {
    expect(drawnAt(400)).toEqual({ heads: ["Name", "Status", "Email"], cells: ["Alice", "ACTIVE", "alice@example.test"] });
    cleanup();
    expect(drawnAt(280).heads).toEqual(["Name", "Status"]);
  });

  it("stands in its declared place in a wider list and in one not measured yet", () => {
    expect(drawnAt(440).heads).toEqual(["Status", "Name", "Email"]);
    cleanup();
    expect(drawnAt(0).heads).toEqual(["Status", "Name", "Email"]);
  });

  it("keeps the declared order among several that lead", () => {
    const columns = [{ key: "a" }, { key: "b", leadsBelow: 500 }, { key: "c", leadsBelow: 300 }, { key: "d", leadsBelow: 500 }];
    expect(leadingFirst(columns, 400).map((column) => column.key)).toEqual(["b", "d", "a", "c"]);
    expect(leadingFirst(columns, 200).map((column) => column.key)).toEqual(["b", "c", "d", "a"]);
  });
});
