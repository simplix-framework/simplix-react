// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { CSSProperties, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@simplix-react/i18n/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  useTranslation: () => ({ t: (key: string) => key, locale: "en" as const, exists: () => true }),
}));

// The editor itself is not what is judged here: a box that keeps the frame's style stands for it.
vi.mock("../../fields/shared/plate-editor-presets", () => {
  const Editor = ({ style }: { style?: CSSProperties }) => <div data-testid="editor" style={style} />;
  const part = { current: () => Editor, again: () => undefined };
  return { PLATE_EDITOR_PRESETS: { basic: part, standard: part, advanced: part } };
});

import { PlateEditorI18nField } from "../../fields/form/plate-editor-i18n-field";
import type { LanguageSelectorPlacement } from "../../fields/shared/language-selector";
import { UIProvider } from "../../provider/ui-provider";

afterEach(cleanup);

const languages = [
  { code: "en", name: "English" },
  { code: "ko", name: "Korean" },
] as never;

function renderField(placement: LanguageSelectorPlacement | undefined, more: { wrap?: (n: ReactNode) => ReactNode; onLanguageChange?: (code: string) => void; languages?: never } = {}) {
  const field = (
    <PlateEditorI18nField
      label="Body"
      value={{}}
      onChange={() => {}}
      languages={more.languages ?? languages}
      selectedLanguage={more.onLanguageChange ? ("en" as never) : undefined}
      onLanguageChange={more.onLanguageChange as never}
      languageSelectorPlacement={placement}
    />
  );
  return render(<>{more.wrap ? more.wrap(field) : field}</>);
}

function where(container: HTMLElement) {
  const selector = container.querySelector('[data-slot="field-language-selector"]');
  const editor = container.querySelector('[data-testid="editor"]');
  const label = container.querySelector("label");
  const inset = container.querySelector('[data-slot="field-language-inset"]');
  return {
    selector,
    inLabelRow: !!selector && !!label?.parentElement?.contains(selector),
    inControlFrame: !!selector && !!inset && inset.contains(selector) && inset.contains(editor),
    placementAttr: selector?.getAttribute("data-placement"),
    control: inset?.getAttribute("data-control"),
  };
}

describe("the language selector of the per-language editor", () => {
  it("stands in the label row when nothing is set", () => {
    const w = where(renderField(undefined).container);
    expect(w.inLabelRow).toBe(true);
    expect(w.inControlFrame).toBe(false);
    expect(w.placementAttr).toBe("label");
  });

  it("stands inside the editor's frame with inset, as the column a multi-line field draws", () => {
    const { container } = renderField("inset");
    const w = where(container);
    expect(w.inControlFrame).toBe(true);
    expect(w.inLabelRow).toBe(false);
    expect(w.placementAttr).toBe("inset");
    expect(w.control).toBe("textarea");
    const rows = [...container.querySelectorAll('[data-slot="field-language-inset"] [role="radiogroup"] [role="radio"]')];
    expect(rows).toHaveLength(2);
    expect(container.querySelector('[data-slot="field-language-fill-bar"]')).not.toBeNull();
  });

  it("takes the installation's placement from UIProvider", () => {
    const { container } = renderField(undefined, {
      wrap: (n) => <UIProvider defaults={{ languageSelectorPlacement: "inset" }}>{n}</UIProvider>,
    });
    const w = where(container);
    expect(w.inControlFrame).toBe(true);
    expect(w.inLabelRow).toBe(false);
  });

  it("lets the field's own placement win over the installation's", () => {
    const { container } = renderField("label", {
      wrap: (n) => <UIProvider defaults={{ languageSelectorPlacement: "inset" }}>{n}</UIProvider>,
    });
    expect(where(container).inLabelRow).toBe(true);
  });

  it("tells the language picked in the column", () => {
    const picked: string[] = [];
    const { container } = renderField("inset", { onLanguageChange: (code) => picked.push(code) });
    const rows = [...container.querySelectorAll<HTMLElement>('[data-slot="field-language-inset"] [role="radio"]')];
    fireEvent.click(rows[1]);
    expect(picked).toEqual(["ko"]);
  });

  it("draws no selector for one language", () => {
    const { container } = renderField("inset", { languages: [{ code: "en", name: "English" }] as never });
    expect(container.querySelector('[data-slot="field-language-selector"]')).toBeNull();
    expect(container.querySelector('[data-slot="field-language-inset"]')).toBeNull();
    expect(container.querySelector('[data-testid="editor"]')).not.toBeNull();
  });

  it.each(["label", "inset"] as const)("stays open on an editor that is only read, at %s", (placement) => {
    const onLanguageChange = vi.fn();
    const { container } = render(
      <PlateEditorI18nField label="Body" value={{}} onChange={() => {}} languages={languages} selectedLanguage={"en" as never} onLanguageChange={onLanguageChange} languageSelectorPlacement={placement} disabled />,
    );
    const press = container.querySelector<HTMLButtonElement>(placement === "label" ? 'button[aria-label="field.nextLanguage"]' : '[role="radio"][aria-checked="false"]')!;
    expect(press.disabled).toBe(false);
    expect(press.closest("fieldset")?.disabled).toBe(false);
    fireEvent.click(press);
    expect(onLanguageChange).toHaveBeenCalledWith("ko");
  });
});
