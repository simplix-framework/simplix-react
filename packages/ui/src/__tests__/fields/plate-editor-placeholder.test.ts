import { describe, expect, it } from "vitest";

import { plateEditorStyle } from "../../fields/plate-editor/components/editor-container.style";

// The editor library writes `opacity: 0.333` on its placeholder inline, over whatever ink the element has.
describe("the placeholder of an empty editor", () => {
  it("is drawn in the muted ink at its full strength, as every other field's is", () => {
    expect(plateEditorStyle.base).toContain("[&_[data-slate-placeholder=true]]:text-muted-foreground");
    expect(plateEditorStyle.base).toContain("[&_[data-slate-placeholder=true]]:opacity-100!");
  });
});
