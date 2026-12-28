// @vitest-environment jsdom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";
import { I18nProvider } from "@simplix-react/i18n/react";

import { CodeInput } from "../../base/inputs/code-input";
import { codeBackspace, codeFocusable, codePaste, codeType } from "../../base/inputs/code-input-model";
import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

afterEach(cleanup);

describe("code input editing rules", () => {
  it("never focuses past the first empty cell or the last cell", () => {
    expect(codeFocusable("12", 5, 6)).toBe(2);
    expect(codeFocusable("123456", 9, 6)).toBe(5);
    expect(codeFocusable("", -1, 6)).toBe(0);
  });

  it("types into the first empty cell and moves on", () => {
    expect(codeType("12", 4, "3", 6)).toEqual({ value: "123", focus: 3 });
  });

  it("fills forward from the cell an autofill lands in, dropping what is not a digit", () => {
    expect(codeType("", 0, "48-29 13", 6)).toEqual({ value: "482913", focus: 5 });
  });

  it("reads the full-width digits of a Japanese input method, typed, filled in and pasted", () => {
    expect(codeType("12", 2, "３", 6)).toEqual({ value: "123", focus: 3 });
    expect(codeType("", 0, "４８２９１３", 6)).toEqual({ value: "482913", focus: 5 });
    expect(codePaste("認証コード：４８２　９１３", 6)).toEqual({ value: "482913", focus: 5 });
  });

  it("keeps the code and the focus when what was typed holds no digit", () => {
    expect(codeType("12", 1, "x", 6)).toEqual({ value: "12", focus: 1 });
  });

  it("replaces a filled cell's digit in place", () => {
    expect(codeType("123", 1, "9", 6)).toEqual({ value: "193", focus: 2 });
  });

  it("clears a filled cell and closes the code up, or steps back from an empty one", () => {
    expect(codeBackspace("123", 1, 6)).toEqual({ value: "13", focus: 1 });
    expect(codeBackspace("123", 3, 6)).toEqual({ value: "12", focus: 2 });
    expect(codeBackspace("", 0, 6)).toEqual({ value: "", focus: 0 });
  });

  it("takes a pasted code's digits as the whole code, and ignores a paste with none", () => {
    expect(codePaste("Your code: 482 913", 6)).toEqual({ value: "482913", focus: 5 });
    expect(codePaste("no digits", 6)).toBeNull();
  });
});

function Controlled({ onComplete, invalid }: { onComplete?: (code: string) => void; invalid?: boolean }) {
  const [code, setCode] = useState("");
  return <CodeInput label="Verification code" value={code} onValueChange={setCode} onComplete={onComplete} invalid={invalid} cellLabel={(at, of) => `digit ${at}/${of}`} />;
}

describe("CodeInput", () => {
  it("shows a full-width digit as the digit it stands for and moves on", () => {
    render(<Controlled />);
    const cells = screen.getAllByRole("textbox") as HTMLInputElement[];
    fireEvent.change(cells[0]!, { target: { value: "１" } });
    expect(cells[0]!.value).toBe("1");
    expect(document.activeElement).toBe(cells[1]);
  });

  it("draws one named cell per digit inside a named group", () => {
    render(<Controlled />);
    expect(screen.getByRole("group", { name: "Verification code" })).toBeDefined();
    const cells = screen.getAllByRole("textbox");
    expect(cells).toHaveLength(6);
    expect(cells[0]?.getAttribute("aria-label")).toBe("digit 1/6");
    expect(cells[0]?.getAttribute("autocomplete")).toBe("one-time-code");
    expect(cells[1]?.getAttribute("autocomplete")).toBe("off");
  });

  it("calls onComplete once the last cell is typed", () => {
    const done = vi.fn();
    render(<Controlled onComplete={done} />);
    const cells = screen.getAllByRole("textbox");
    for (const [index, digit] of ["4", "8", "2", "9", "1", "3"].entries()) fireEvent.keyDown(cells[index] as HTMLElement, { key: digit });
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith("482913");
    expect((cells[5] as HTMLInputElement).value).toBe("3");
  });

  it("fills every cell from a paste", () => {
    render(<Controlled />);
    const cells = screen.getAllByRole("textbox");
    fireEvent.paste(cells[0] as HTMLElement, { clipboardData: { getData: () => "482913" } });
    expect(cells.map((cell) => (cell as HTMLInputElement).value).join("")).toBe("482913");
  });

  it("keeps every digit typed faster than a redraw", () => {
    const done = vi.fn();
    render(<Controlled onComplete={done} />);
    const cells = screen.getAllByRole("textbox") as HTMLInputElement[];
    (cells[0] as HTMLInputElement).focus();
    // One act() batch: no rerender between the keys, as when digits arrive faster than a redraw.
    act(() => {
      for (const digit of ["4", "8", "2", "9", "1", "3"]) fireEvent.keyDown(document.activeElement as HTMLElement, { key: digit });
    });
    expect(cells.map((cell) => cell.value).join("")).toBe("482913");
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith("482913");
  });

  it("applies a paste and a run of Backspace across cells in one batch", () => {
    render(<Controlled />);
    const cells = screen.getAllByRole("textbox") as HTMLInputElement[];
    (cells[0] as HTMLInputElement).focus();
    act(() => {
      fireEvent.paste(document.activeElement as HTMLElement, { clipboardData: { getData: () => "482913" } });
      for (let press = 0; press < 4; press++) fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Backspace" });
    });
    expect(cells.map((cell) => cell.value).join("")).toBe("48");
    expect(document.activeElement).toBe(cells[2]);
  });

  it("keeps every digit when the parent takes the value asynchronously", async () => {
    vi.useFakeTimers();
    try {
      const done = vi.fn();
      let calls = 0;
      function Later() {
        const [code, setCode] = useState("");
        // Each edit is taken 5 ms after the one before it, so the echoes are drawn one at a time.
        return <CodeInput label="Code" value={code} onValueChange={(next) => setTimeout(() => setCode(next), 5 * ++calls)} onComplete={done} />;
      }
      render(<Later />);
      const cells = screen.getAllByRole("textbox") as HTMLInputElement[];
      (cells[0] as HTMLInputElement).focus();
      act(() => {
        for (const digit of ["4", "8", "2"]) fireEvent.keyDown(document.activeElement as HTMLElement, { key: digit });
      });
      // The first echo lands while two edits are still on their way, and the user keeps typing.
      await act(async () => {
        vi.advanceTimersByTime(5);
      });
      act(() => {
        for (const digit of ["9", "1", "3"]) fireEvent.keyDown(document.activeElement as HTMLElement, { key: digit });
      });
      await act(async () => {
        vi.runAllTimers();
      });
      expect(cells.map((cell) => cell.value).join("")).toBe("482913");
      expect(done).toHaveBeenCalledTimes(1);
      expect(done).toHaveBeenCalledWith("482913");
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts from a value the parent sets on its own, such as a cleared refused code", () => {
    function Clearing() {
      const [code, setCode] = useState("");
      return (
        <>
          <CodeInput label="Code" value={code} onValueChange={setCode} />
          <button type="button" onClick={() => setCode("")}>
            clear
          </button>
        </>
      );
    }
    render(<Clearing />);
    const cells = screen.getAllByRole("textbox") as HTMLInputElement[];
    (cells[0] as HTMLInputElement).focus();
    act(() => {
      for (const digit of ["4", "8", "2"]) fireEvent.keyDown(document.activeElement as HTMLElement, { key: digit });
    });
    fireEvent.click(screen.getByRole("button", { name: "clear" }));
    (cells[0] as HTMLInputElement).focus();
    act(() => {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: "7" });
    });
    expect(cells.map((cell) => cell.value).join("")).toBe("7");
  });

  it("marks every cell invalid for a refused code and passes a kit's cell attributes on", () => {
    render(<CodeInput label="Code" value="" onValueChange={() => {}} invalid cellAttributes={{ "data-part": "kit-cell" }} />);
    for (const cell of screen.getAllByRole("textbox")) {
      expect(cell.getAttribute("aria-invalid")).toBe("true");
      expect(cell.getAttribute("data-invalid")).toBe("true");
      expect(cell.getAttribute("data-part")).toBe("kit-cell");
      expect(cell.getAttribute("data-slot")).toBe("code-input-cell");
    }
  });
});

describe("code input editing rules for letters", () => {
  it("takes letters and digits in upper case", () => {
    expect(codeType("", 0, "c", 4, "alphanumeric")).toEqual({ value: "C", focus: 1 });
    expect(codeType("CB", 2, "x8", 4, "alphanumeric")).toEqual({ value: "CBX8", focus: 3 });
  });

  it("reads a full-width digit as the digit it stands for in a code of letters", () => {
    expect(codeType("CBX", 3, "８", 4, "alphanumeric")).toEqual({ value: "CBX8", focus: 3 });
    expect(codePaste("CBX８", 4, "alphanumeric")).toEqual({ value: "CBX8", focus: 3 });
  });

  it("drops what is no letter of A to Z, also one that upper case would turn into some", () => {
    expect(codeType("C", 1, "ㅊ-é ß*", 4, "alphanumeric")).toEqual({ value: "C", focus: 1 });
  });

  it("takes a pasted code's letters and digits as the whole code, and ignores a paste with none", () => {
    expect(codePaste(" cb-x8 ", 4, "alphanumeric")).toEqual({ value: "CBX8", focus: 3 });
    expect(codePaste("코드", 4, "alphanumeric")).toBeNull();
  });
});

function Lettered({ onComplete, length = 4 }: { onComplete?: (code: string) => void; length?: number }) {
  const [code, setCode] = useState("");
  return <CodeInput label="Code" length={length} characters="alphanumeric" value={code} onValueChange={setCode} onComplete={onComplete} />;
}

interface KeyStep {
  on: "keydown" | "keyup";
  key: string;
  code: string;
  keyCode?: number;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

/** Text the browser writes over what is selected in the focused cell, with the input event it sends for it. */
interface TextStep {
  on: "input";
  inputType: string;
  data: string;
  isComposing: boolean;
}

interface CompositionStep {
  on: "compositionstart" | "compositionupdate" | "compositionend";
  data: string;
}

type Step = KeyStep | TextStep | CompositionStep;

const down = (key: string, code: string, keyCode?: number, held: Partial<KeyStep> = {}): Step => ({ on: "keydown", key, code, keyCode, ...held });
const up = (key: string, code: string, keyCode?: number): Step => ({ on: "keyup", key, code, keyCode });
const text = (inputType: string, data: string, isComposing: boolean): Step => ({ on: "input", inputType, data, isComposing });
const starts: Step = { on: "compositionstart", data: "" };
const updates = (data: string): Step => ({ on: "compositionupdate", data });
const ends = (data: string): Step => ({ on: "compositionend", data });

const cellsOf = () => screen.getAllByRole("textbox") as HTMLInputElement[];
const shown = () => cellsOf().map((cell) => cell.value).join("");
const focusedCell = () => cellsOf().indexOf(document.activeElement as HTMLInputElement) + 1;

/** Sends each step to the cell that has the focus at that moment, as a browser does; returns whether the last one was left to the browser. */
function send(...steps: Step[]): boolean {
  let left = true;
  for (const step of steps) {
    const cell = document.activeElement as HTMLInputElement;
    if (step.on === "input") {
      const value = cell.value.slice(0, cell.selectionStart ?? 0) + step.data + cell.value.slice(cell.selectionEnd ?? 0);
      left = fireEvent.input(cell, { target: { value }, inputType: step.inputType, data: step.data, isComposing: step.isComposing });
    } else if (step.on === "keydown") left = fireEvent.keyDown(cell, step);
    else if (step.on === "keyup") left = fireEvent.keyUp(cell, step);
    else if (step.on === "compositionstart") left = fireEvent.compositionStart(cell, step);
    else if (step.on === "compositionupdate") left = fireEvent.compositionUpdate(cell, step);
    else left = fireEvent.compositionEnd(cell, step);
  }
  return left;
}

describe("CodeInput of letters and digits", () => {
  it("takesLettersAndDigitsInUpperCase", () => {
    const done = vi.fn();
    render(<Lettered onComplete={done} />);
    cellsOf()[0]?.focus();
    send(down("c", "KeyC"), down("b", "KeyB"), down("x", "KeyX"), down("8", "Digit8"));
    expect(shown()).toBe("CBX8");
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith("CBX8");
  });

  it("dropsWhatIsNeitherLetterNorDigit", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("-", "Minus"), down(" ", "Space"), down("*", "Digit8", 56, { shiftKey: true }), down("é", "Digit2", 50), down("Dead", "KeyE", 69));
    expect(shown()).toBe("");
    // What the browser then writes for a key left to it is dropped from the cell as well.
    send(text("insertText", "é", false));
    expect(shown()).toBe("");
    expect(focusedCell()).toBe(1);
  });

  it("fillsEveryCellFromAPaste", () => {
    render(<Lettered />);
    fireEvent.paste(cellsOf()[0] as HTMLElement, { clipboardData: { getData: () => " cbx8 " } });
    expect(shown()).toBe("CBX8");
    expect(focusedCell()).toBe(4);
  });

  it("takesTheKeyPressedWhileKoreanIsOn", () => {
    render(<Lettered />);
    const [first] = cellsOf();
    first?.focus();
    fireEvent.keyDown(first as HTMLElement, { key: "Process", code: "KeyC" });
    fireEvent.change(document.activeElement as HTMLElement, { target: { value: "ㅊ" } });
    expect(shown()).toBe("C");
    expect(focusedCell()).toBe(2);
  });

  it("namesACellAsACharacter", async () => {
    const named = { en: "Character 1 of 4", ko: "4자리 중 1번째 글자", ja: "4文字中1文字目" };
    for (const [locale, catalogue] of Object.entries({ en, ko, ja })) {
      const adapter = new I18nextAdapter({ defaultLocale: locale, fallbackLocale: locale, resources: { [locale]: { "simplix/ui": catalogue } } });
      await adapter.initialize();
      render(
        <I18nProvider adapter={adapter}>
          <Lettered />
        </I18nProvider>,
      );
      expect(cellsOf()[0]?.getAttribute("aria-label")).toBe(named[locale as keyof typeof named]);
      cleanup();
    }
  });

  it("offersNoOneTimeCode", () => {
    render(<Lettered />);
    for (const cell of cellsOf()) {
      expect(cell.getAttribute("autocomplete")).toBe("off");
      expect(cell.getAttribute("inputmode")).toBe("text");
      expect(cell.getAttribute("autocapitalize")).toBe("characters");
      expect(cell.hasAttribute("pattern")).toBe(false);
    }
  });

  it("keepsDigitsAsTheDefault", () => {
    render(<Controlled />);
    const [first] = cellsOf();
    first?.focus();
    expect(send(down("c", "KeyC", 67))).toBe(true);
    send(text("insertText", "c", false), down("Process", "KeyC", 229), down("Process", "Digit8", 229));
    expect(shown()).toBe("");
    expect(focusedCell()).toBe(1);
    expect(first?.getAttribute("inputmode")).toBe("numeric");
    expect(first?.getAttribute("pattern")).toBe("[0-9]*");
    expect(first?.hasAttribute("autocapitalize")).toBe(false);
    // An input method that has hold of a key changes nothing for a code of digits.
    send(down("4", "Digit4", 229), text("insertText", "8", false), down("ArrowLeft", "ArrowLeft", 229));
    expect(shown()).toBe("48");
    expect(focusedCell()).toBe(2);
  });

  it("takes a letter whatever Shift and Caps Lock say, with an input method on or off", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("C", "KeyC", 67, { shiftKey: true }), down("B", "KeyB", 66), down("ㅃ", "KeyQ", 229, { shiftKey: true }), down("Process", "KeyX", 229, { shiftKey: true }));
    expect(shown()).toBe("CBQX");
  });

  it("takes no digit from a digit key held with Shift while an input method is on", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("Process", "Digit8", 229, { shiftKey: true }), text("insertCompositionText", "*", true));
    expect(shown()).toBe("");
  });

  it("takes the numeric pad", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("8", "Numpad8", 104), up("8", "Numpad8", 104), down("Process", "Numpad4", 229));
    expect(shown()).toBe("84");
  });

  it("takes the letter a layout names, not the one at its place on the keyboard", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    // AZERTY: the key at Q writes a, the key at 2 writes é without Shift and 2 with it.
    send(down("a", "KeyQ", 65), down("é", "Digit2", 50), down("2", "Digit2", 50, { shiftKey: true }));
    expect(shown()).toBe("A2");
  });

  it("leaves a shortcut to the browser", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    for (const held of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(send(down("c", "KeyC", 67, held))).toBe(true);
      expect(send(down("ㅊ", "KeyC", 67, held))).toBe(true);
      expect(send(down("Process", "KeyC", 229, held))).toBe(true);
    }
    expect(shown()).toBe("");
  });
});

/*
 * The events of a browser for c, b, x and 8 pressed one after another, one row a key. With the
 * Korean two-set layout on, the keys are ㅊ, ㅠ, ㅌ and 8, and 8 also ends the composition ㅌ began.
 * `beforeinput` stands before every `input` and is left out: the component does not listen to it.
 */
const KOREAN: Record<string, Step[][]> = {
  "Chromium on Windows": [
    [down("Process", "KeyC", 229), starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), up("Process", "KeyC", 229)],
    [down("Process", "KeyB", 229), starts, updates("ㅠ"), text("insertCompositionText", "ㅠ", true), up("Process", "KeyB", 229)],
    [down("Process", "KeyX", 229), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), up("Process", "KeyX", 229)],
    // The key that ends a composition comes twice: held by the input method, then as itself.
    [down("Process", "Digit8", 229), text("insertCompositionText", "ㅌ", true), ends("ㅌ"), down("8", "Digit8", 56), up("8", "Digit8", 56)],
  ],
  "Chromium on macOS": [
    [down("ㅊ", "KeyC", 229), starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), up("ㅊ", "KeyC", 67)],
    // The input method goes on with the syllable it began in the cell before.
    [down("ㅠ", "KeyB", 229), starts, updates("츄"), text("insertCompositionText", "츄", true), up("ㅠ", "KeyB", 66)],
    [down("ㅌ", "KeyX", 229), text("insertCompositionText", "츄", true), ends("츄"), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), up("ㅌ", "KeyX", 88)],
    // The digit is committed together with the syllable before it.
    [down("8", "Digit8", 229), text("insertCompositionText", "ㅌ8", true), ends("ㅌ8"), up("8", "Digit8", 56)],
  ],
  // Chromium ends the composition without an event when React draws the cell's value again, and the
  // input method then commits as plain text.
  "Chromium on macOS, the composition gone by the time it is committed": [
    [down("ㅊ", "KeyC", 229), starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), up("ㅊ", "KeyC", 67)],
    [down("ㅠ", "KeyB", 229), starts, updates("츄"), text("insertCompositionText", "츄", true), up("ㅠ", "KeyB", 66)],
    [down("ㅌ", "KeyX", 229), text("insertText", "츄", false), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), up("ㅌ", "KeyX", 88)],
    [down("8", "Digit8", 229), text("insertText", "ㅌ8", false), up("8", "Digit8", 56)],
  ],
  "Firefox on Windows": [
    [down("Process", "KeyC", 229), starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), up("Process", "KeyC", 229)],
    [down("Process", "KeyB", 229), ends("ㅊ"), text("insertCompositionText", "ㅊ", false), starts, updates("ㅠ"), text("insertCompositionText", "ㅠ", true), up("Process", "KeyB", 229)],
    [down("Process", "KeyX", 229), ends("ㅠ"), text("insertCompositionText", "ㅠ", false), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), up("Process", "KeyX", 229)],
    [down("Process", "Digit8", 229), ends("ㅌ"), text("insertCompositionText", "ㅌ", false), down("8", "Digit8", 56), up("8", "Digit8", 56)],
  ],
  // One keydown for the digit: the input method commits the jamo, then inserts the digit as plain text.
  "Firefox on macOS": [
    [down("Process", "KeyC", 229), starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), up("Process", "KeyC", 229)],
    [down("Process", "KeyB", 229), ends("ㅊ"), text("insertCompositionText", "ㅊ", false), starts, updates("ㅠ"), text("insertCompositionText", "ㅠ", true), up("Process", "KeyB", 229)],
    [down("Process", "KeyX", 229), ends("ㅠ"), text("insertCompositionText", "ㅠ", false), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), up("Process", "KeyX", 229)],
    [down("Process", "Digit8", 229), ends("ㅌ"), text("insertCompositionText", "ㅌ", false), text("insertText", "8", false), up("8", "Digit8", 56)],
  ],
  // The system's own Korean input method opens no composition: it inserts the jamo as plain text,
  // before the keydown, and leaves the digit to the keyboard.
  "Safari, the input method of the system": [
    [text("insertText", "ㅊ", false), down("ㅊ", "KeyC", 229), up("ㅊ", "KeyC", 67)],
    [text("insertText", "ㅠ", false), down("ㅠ", "KeyB", 229), up("ㅠ", "KeyB", 66)],
    [text("insertText", "ㅌ", false), down("ㅌ", "KeyX", 229), up("ㅌ", "KeyX", 88)],
    [down("8", "Digit8", 56), up("8", "Digit8", 56)],
  ],
  // The same, when it goes on with the syllable it began in the cell before and replaces it.
  "Safari, the input method of the system within a syllable": [
    [text("insertText", "ㅊ", false), down("ㅊ", "KeyC", 229), up("ㅊ", "KeyC", 67)],
    [text("insertReplacementText", "츄", false), down("ㅠ", "KeyB", 229), up("ㅠ", "KeyB", 66)],
    [text("insertReplacementText", "츝", false), down("ㅌ", "KeyX", 229), up("ㅌ", "KeyX", 88)],
    [down("8", "Digit8", 56), up("8", "Digit8", 56)],
  ],
  // Safari sends the composition of a key before its keydown.
  "Safari, an input method that composes": [
    [starts, updates("ㅊ"), text("insertCompositionText", "ㅊ", true), down("ㅊ", "KeyC", 229), up("ㅊ", "KeyC", 67)],
    [updates("츄"), text("insertCompositionText", "츄", true), down("ㅠ", "KeyB", 229), up("ㅠ", "KeyB", 66)],
    [text("insertFromComposition", "츄", true), ends("츄"), starts, updates("ㅌ"), text("insertCompositionText", "ㅌ", true), down("ㅌ", "KeyX", 229), up("ㅌ", "KeyX", 88)],
    [text("insertFromComposition", "ㅌ", true), ends("ㅌ"), down("8", "Digit8", 229), up("8", "Digit8", 56)],
  ],
};

/** The same orders for an input method that composes in Latin letters, such as pinyin: the text of a key is the letter already taken from it. */
const LATIN: Record<string, (letter: string, code: string, keyCode: number) => Step[]> = {
  "Chromium on Windows": (letter, code) => [down("Process", code, 229), starts, updates(letter), text("insertCompositionText", letter, true), up("Process", code, 229)],
  "Chromium on macOS": (letter, code, keyCode) => [down(letter, code, 229), starts, updates(letter), text("insertCompositionText", letter, true), up(letter, code, keyCode)],
  Firefox: (letter, code) => [down("Process", code, 229), starts, updates(letter), ends(letter), text("insertCompositionText", letter, false), up("Process", code, 229)],
  Safari: (letter, code, keyCode) => [starts, updates(letter), text("insertCompositionText", letter, true), down(letter, code, 229), up(letter, code, keyCode)],
};

describe("CodeInput of letters while an input method is on", () => {
  for (const [browser, keys] of Object.entries(KOREAN)) {
    // Four cells are full after the last key; a fifth shows a character that came twice.
    it.each([4, 5])(`takes each key once and leaves no jamo in %i cells: ${browser}`, (length) => {
      const done = vi.fn();
      render(<Lettered length={length} onComplete={done} />);
      cellsOf()[0]?.focus();
      for (const [index, steps] of keys.entries()) {
        for (const step of steps) {
          send(step);
          expect(shown()).toMatch(/^[A-Z0-9]*$/);
        }
        expect(shown()).toBe("CBX8".slice(0, index + 1));
        expect(focusedCell()).toBe(Math.min(index + 2, length));
      }
      expect(done.mock.calls).toEqual(length === 4 ? [["CBX8"]] : []);
    });
  }

  for (const [browser, press] of Object.entries(LATIN)) {
    it(`takes a letter once when the composition writes that letter too: ${browser}`, () => {
      render(<Lettered />);
      cellsOf()[0]?.focus();
      send(...press("c", "KeyC", 67));
      expect(shown()).toBe("C");
      send(...press("c", "KeyC", 67), ...press("b", "KeyB", 66));
      expect(shown()).toBe("CCB");
      expect(focusedCell()).toBe(4);
    });
  }

  it("takes the text of an on-screen keyboard that names no key", () => {
    const done = vi.fn();
    render(<Lettered onComplete={done} />);
    cellsOf()[0]?.focus();
    for (const letter of ["c", "b", "x"]) {
      send(down("Unidentified", "", 229), starts, updates(letter), text("insertCompositionText", letter, true), up("Unidentified", "", 229));
    }
    send(down("Unidentified", "", 229), text("insertText", "8", false), up("Unidentified", "", 229));
    expect(shown()).toBe("CBX8");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("takes the same digit pressed twice as two", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    const ending = [down("Process", "Digit8", 229), ends("ㅌ"), down("8", "Digit8", 56), up("8", "Digit8", 56)];
    send(...ending);
    expect(shown()).toBe("8");
    send(down("8", "Digit8", 56), up("8", "Digit8", 56));
    expect(shown()).toBe("88");
    // Held by the input method and never sent as itself: the release ends the press.
    send(down("8", "Digit8", 229), up("8", "Digit8", 56), down("8", "Digit8", 56), up("8", "Digit8", 56));
    expect(shown()).toBe("8888");
  });

  it("takes the first digit after a return to the code when the last key was released elsewhere", () => {
    render(
      <>
        <Lettered />
        <button type="button">elsewhere</button>
      </>,
    );
    cellsOf()[0]?.focus();
    send(down("8", "Digit8", 229));
    act(() => screen.getByRole("button").focus());
    act(() => cellsOf()[1]?.focus());
    send(down("8", "Digit8", 56));
    expect(shown()).toBe("88");
  });

  it("clears a cell with Backspace while a composition is open", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("c", "KeyC", 67), up("c", "KeyC", 67), down("b", "KeyB", 66), up("b", "KeyB", 66));
    send(down("Process", "Backspace", 229), text("insertCompositionText", "", true), ends(""), up("Process", "Backspace", 229));
    expect(shown()).toBe("C");
    expect(focusedCell()).toBe(2);
  });

  it("moves one cell for an arrow that ends a composition, and leaves Enter to the form", () => {
    render(<Lettered />);
    cellsOf()[0]?.focus();
    send(down("c", "KeyC", 67), down("b", "KeyB", 66), down("x", "KeyX", 88));
    // macOS names the arrow both times, Windows only the second time.
    send(down("ArrowLeft", "ArrowLeft", 229), ends("ㅌ"), up("ArrowLeft", "ArrowLeft", 37), down("ArrowLeft", "ArrowLeft", 37), up("ArrowLeft", "ArrowLeft", 37));
    expect(focusedCell()).toBe(3);
    send(down("Process", "ArrowLeft", 229), ends("ㅌ"), down("ArrowLeft", "ArrowLeft", 37), up("ArrowLeft", "ArrowLeft", 37));
    expect(focusedCell()).toBe(2);
    expect(send(down("Process", "Enter", 229), ends("ㅌ"), down("Enter", "Enter", 13))).toBe(true);
  });
});
