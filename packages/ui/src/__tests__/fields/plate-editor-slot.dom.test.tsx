// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({ t: (key: string) => key, locale: "en" as const, exists: () => true }),
}));

// The editor's code is a file of its own: each fetch of it is answered by the test.
const fetches = vi.hoisted(() => [] as { give: () => void; lose: () => void }[]);
vi.mock("../../fields/shared/plate-editor-presets", async () => {
  const { latePart } = await import("../../base/display/late-part");
  const Editor = ({ value }: { value: unknown }) => <div data-testid="editor">{JSON.stringify(value)}</div>;
  const preset = latePart(
    () =>
      new Promise<typeof Editor>((give, lose) => {
        fetches.push({ give: () => give(Editor), lose: () => lose(new TypeError("Failed to fetch dynamically imported module")) });
      }),
  );
  return { PLATE_EDITOR_PRESETS: { standard: preset } };
});

import { PlateEditorField } from "../../fields/form/plate-editor-field";

const changed = vi.fn();
const form = () => (
  <form>
    <input aria-label="title" defaultValue="" />
    <PlateEditorField label="Body" value="Stored" onChange={changed} defaultHeight={280} />
  </form>
);
const slot = () => document.querySelector<HTMLElement>('[data-slot="plate-editor-slot"]');
const settle = (run: () => void) => act(async () => run());

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  changed.mockClear();
  vi.restoreAllMocks();
});

describe("the place of an editor whose code comes after the form", () => {
  it("keeps the form as typed where the code is lost, and fetches it again on a press and as the connection returns", async () => {
    render(form());
    // On its way: a box of the editor's height that says so, where the field drew nothing at all.
    expect(slot()?.getAttribute("role")).toBe("status");
    expect(slot()?.textContent).toBe("common.loading");
    expect(slot()?.style.minHeight).toBe("calc(322px)");
    fireEvent.change(screen.getByLabelText("title"), { target: { value: "Safety rules" } });

    await settle(() => fetches[0]?.lose());
    expect(screen.getByRole("alert").textContent).toBe("plateEditor.loadFailedcommon.retry");
    expect((screen.getByLabelText("title") as HTMLInputElement).value).toBe("Safety rules");
    expect(changed).not.toHaveBeenCalled();

    // A second loss, then the connection comes back: nobody has to press.
    await settle(() => fireEvent.click(screen.getByRole("button", { name: "common.retry" })));
    expect(fetches).toHaveLength(2);
    await settle(() => fetches[1]?.lose());
    // Lost again, as a file a deploy replaced is: the page loaded anew is offered, with what it costs.
    expect(screen.getByRole("alert").textContent).toBe("plateEditor.loadFailedAgaincommon.retryplateEditor.reloadPage");
    await settle(() => void window.dispatchEvent(new Event("online")));
    expect(fetches).toHaveLength(3);
    await settle(() => fetches[2]?.give());

    expect(screen.getByTestId("editor").textContent).toContain("Stored");
    expect(slot()).toBeNull();
    expect((screen.getByLabelText("title") as HTMLInputElement).value).toBe("Safety rules");
    expect(changed).not.toHaveBeenCalled();
  });

  it("fetches nothing again for the next form once the code is here", () => {
    const before = fetches.length;
    render(form());
    expect(screen.getByTestId("editor")).toBeTruthy();
    expect(fetches).toHaveLength(before);
  });
});
