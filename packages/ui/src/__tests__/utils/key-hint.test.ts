import { describe, expect, it } from "vitest";

import { isApplePlatform, keyHint } from "../../utils/key-hint";

describe("keyHint", () => {
  it("names the modifier Ctrl on a keyboard that is not Apple's", () => {
    expect(keyHint("mod+b", "Win32")).toBe("Ctrl+B");
    expect(keyHint("mod+i", "Linux x86_64")).toBe("Ctrl+I");
    expect(keyHint("mod+shift+x", "Windows")).toBe("Ctrl+Shift+X");
    expect(keyHint("mod+alt+8", "Win32")).toBe("Ctrl+Alt+8");
  });

  it("names the modifier Cmd, and Alt as Option, on an Apple keyboard", () => {
    expect(keyHint("mod+b", "MacIntel")).toBe("Cmd+B");
    expect(keyHint("mod+shift+x", "macOS")).toBe("Cmd+Shift+X");
    expect(keyHint("mod+alt+8", "MacIntel")).toBe("Cmd+Option+8");
    expect(keyHint("mod+i", "iPhone")).toBe("Cmd+I");
    expect(keyHint("mod+i", "iPad")).toBe("Cmd+I");
  });

  it("keeps a key that is no letter as it is written", () => {
    expect(keyHint("mod+,", "Win32")).toBe("Ctrl+,");
    expect(keyHint("mod+.", "MacIntel")).toBe("Cmd+.");
  });

  it("reads a platform it is not told as no Apple keyboard", () => {
    expect(isApplePlatform("")).toBe(false);
    expect(isApplePlatform(undefined as never)).toBe(typeof navigator !== "undefined" && /Mac|iP(hone|ad|od)/i.test(navigator.platform ?? ""));
    expect(keyHint("mod+b", "")).toBe("Ctrl+B");
  });
});
