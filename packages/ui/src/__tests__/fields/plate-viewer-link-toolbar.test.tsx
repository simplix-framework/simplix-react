// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { Plate, usePlateEditor } from "platejs/react";
import { afterEach, describe, expect, it } from "vitest";

import { Editor } from "../../fields/plate-editor/components/editor-container";
import { PlateViewerImpl } from "../../fields/plate-editor/plate-viewer-impl";
import { LinkKit } from "../../fields/plate-editor/plugins/link-kit";

afterEach(cleanup);

const VALUE = [{ type: "p", children: [{ text: "See " }, { type: "a", url: "https://example.invalid", children: [{ text: "the page" }] }, { text: "." }] }];

function EditableHarness() {
  const editor = usePlateEditor({ plugins: [...LinkKit], value: VALUE });
  return (
    <Plate editor={editor}>
      <Editor padding="none" />
    </Plate>
  );
}

describe("the link toolbars of a rich text value", () => {
  it("are not drawn by the viewer, which has no link to insert or edit", () => {
    const { container } = render(<PlateViewerImpl variant="basic" value={VALUE} />);
    expect(container.querySelector("a")?.textContent).toBe("the page");
    // A page that shows a document has no tab stop for a toolbar nobody can open.
    expect(container.querySelectorAll("button")).toHaveLength(0);
    expect(container.querySelectorAll("input")).toHaveLength(0);
  });

  it("are drawn by an editor that can change the value", () => {
    const { container } = render(<EditableHarness />);
    expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
  });
});
