/** What `navigator` tells of the reader's platform, in the form each browser has it. */
function readPlatform(): string {
  if (typeof navigator === "undefined") return "";
  const told = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform;
  return told || navigator.platform || "";
}

/**
 * Whether the reader's keyboard is Apple's, where Command stands in the place Control has
 * elsewhere and Alt is labelled Option.
 *
 * @param platform - The platform name to judge; the browser's own when omitted.
 */
export function isApplePlatform(platform: string = readPlatform()): boolean {
  return /Mac|iP(hone|ad|od)/i.test(platform ?? "");
}

/**
 * Names a key combination as the reader's keyboard labels it, for a hint beside a control.
 *
 * <p>The combination is written the way a key binding is: keys joined by `+`, `mod` for the
 * platform's main modifier. `mod` reads 「Cmd」 on an Apple keyboard and 「Ctrl」 elsewhere, `alt`
 * reads 「Option」 on an Apple keyboard, a letter is drawn in upper case, and any other key as it
 * is written.
 *
 * @example
 * keyHint("mod+b");        // "Ctrl+B" on Windows, "Cmd+B" on a Mac
 * keyHint("mod+alt+8");    // "Ctrl+Alt+8" on Windows, "Cmd+Option+8" on a Mac
 *
 * @param combination - The keys, joined by `+`.
 * @param platform - The platform name to judge; the browser's own when omitted.
 */
export function keyHint(combination: string, platform?: string): string {
  const apple = platform === undefined ? isApplePlatform() : isApplePlatform(platform);
  return combination
    .split("+")
    .map((key) => {
      switch (key.toLowerCase()) {
        case "mod":
          return apple ? "Cmd" : "Ctrl";
        case "alt":
          return apple ? "Option" : "Alt";
        case "shift":
          return "Shift";
        case "ctrl":
          return "Ctrl";
        default:
          return key.length === 1 ? key.toUpperCase() : key;
      }
    })
    .join("+");
}
