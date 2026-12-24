// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { EditorWrapper } from "../../fields/plate-editor/components/editor-container";

afterEach(cleanup);

it("keeps the sticky toolbar's stacking inside the editor's own box", () => {
  const { container } = render(<EditorWrapper>text</EditorWrapper>);
  expect(container.querySelector('[data-slot="plate-editor-wrapper"]')?.classList.contains("isolate")).toBe(true);
});
