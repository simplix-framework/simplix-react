import { describe, expect, it } from "vitest";

import { listOnlyPage } from "../commands/scaffold-crud.js";

/**
 * An entity that offers a list and no record of its own (an inbox of steps, a feed of events) is a
 * page where its rows open a record another screen draws and the page's blocks supply it.
 */
describe("listOnlyPage", () => {
  const drawsIt = "{{#if recordInBlocks}}blocks.renderRecord{{/if}}";

  it("gives a list-only entity a page when the template draws the shape and the page has blocks", () => {
    expect(listOnlyPage({ hasList: true, hasDetail: false }, drawsIt, true)).toBe(true);
  });

  it("gives none without a blocks file, whose record the rows would open", () => {
    expect(listOnlyPage({ hasList: true, hasDetail: false }, drawsIt, false)).toBe(false);
  });

  it("gives none under a template that would import a detail widget the entity never gets", () => {
    expect(listOnlyPage({ hasList: true, hasDetail: false }, "<EntityDetail />", true)).toBe(false);
  });

  it("leaves an entity with a record, a tree, or no list to the shapes it already has", () => {
    expect(listOnlyPage({ hasList: true, hasDetail: true }, drawsIt, true)).toBe(false);
    expect(listOnlyPage({ hasList: true, hasDetail: false, hasTree: true }, drawsIt, true)).toBe(false);
    expect(listOnlyPage({ hasList: false, hasDetail: false }, drawsIt, true)).toBe(false);
  });
});
