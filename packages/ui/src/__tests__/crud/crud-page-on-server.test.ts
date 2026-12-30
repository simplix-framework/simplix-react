import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CrudSearch } from "../../crud/patterns/crud-search";
import { useCrudNavigation, useCrudPageState } from "../../crud/patterns/use-crud-page";

/** A page of a list and its record is drawn where no document stands, and no name of the browser with it. */
describe("the state of a CRUD page on the server", () => {
  it.each<[string, CrudSearch]>([["empty", {}], ["new", { mode: "new" }], ["detail", { id: "1" }]])("is read with no element to hold a focus: %s", (view, search) => {
    expect(typeof HTMLElement).toBe("undefined");
    const Page = () => createElement("p", null, useCrudPageState("panel", useCrudNavigation(search, () => undefined)).state.view);
    expect(renderToStaticMarkup(createElement(Page))).toBe(`<p>${view}</p>`);
  });
});
