// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";

import { SignaturePad } from "../../base/inputs/signature-pad";

/** The lines the canvas holds, in CSS pixels of the pad. Setting its size empties it, as a browser does. */
let lines: { from: [number, number]; to: [number, number] }[] = [];
let texts: { text: string; x: number; maxWidth: number | undefined }[] = [];
let padWidth = 357;
let resized: (() => void)[] = [];

/** A 2D context that keeps what is drawn on it, through the scales set on it. */
function contextOf(canvas: HTMLCanvasElement) {
  let scale = 1;
  let at: [number, number] = [0, 0];
  let path: typeof lines = [];
  const reset = () => {
    scale = 1;
    lines = [];
    texts = [];
  };
  for (const side of ["width", "height"] as const) {
    let value = canvas[side];
    Object.defineProperty(canvas, side, {
      configurable: true,
      get: () => value,
      set: (next: number) => {
        value = next;
        reset();
      },
    });
  }
  return {
    scale: (x: number) => (scale *= x),
    fillRect: () => undefined,
    fillText: (text: string, x: number, _y: number, maxWidth?: number) => texts.push({ text, x: x * scale, maxWidth }),
    beginPath: () => (path = []),
    moveTo: (x: number, y: number) => (at = [x * scale, y * scale]),
    lineTo: (x: number, y: number) => {
      const to: [number, number] = [x * scale, y * scale];
      path.push({ from: at, to });
      at = to;
    },
    stroke: () => lines.push(...path),
  };
}

const contexts = new WeakMap<HTMLCanvasElement, ReturnType<typeof contextOf>>();

beforeEach(() => {
  lines = [];
  texts = [];
  padWidth = 357;
  resized = [];
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockImplementation(() => padWidth);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    if (!contexts.has(this)) contexts.set(this, contextOf(this));
    return contexts.get(this) as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(() => `data:lines-${lines.length}`);
  HTMLCanvasElement.prototype.setPointerCapture = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pad = () => document.querySelector("canvas")!;

function pointer(type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel", x: number, y: number, id = 1) {
  const event = new MouseEvent(type.toLowerCase(), { bubbles: true, clientX: x, clientY: y });
  Object.defineProperties(event, { pointerId: { value: id }, isPrimary: { value: id === 1 } });
  fireEvent(pad(), event);
}

function draw(points: [number, number][]) {
  points.forEach(([x, y], index) => pointer(index === 0 ? "pointerDown" : "pointerMove", x, y));
  const [x, y] = points.at(-1)!;
  pointer("pointerUp", x, y);
}

function resizeTo(width: number) {
  padWidth = width;
  act(() => resized.forEach((tell) => tell()));
}

describe("SignaturePad, drawn", () => {
  it("draws under the finger after a phone was turned to the side", () => {
    render(<SignaturePad mode="drawn" />);
    resizeTo(571);
    draw([[400, 60], [500, 80]]);
    expect(pad().width).toBe(571);
    expect(lines).toEqual([{ from: [400, 60], to: [500, 80] }]);
  });

  it("draws under the finger where the width changed a moment before the browser told of it", () => {
    render(<SignaturePad mode="drawn" />);
    padWidth = 571;
    draw([[400, 60], [500, 80]]);
    expect(lines).toEqual([{ from: [400, 60], to: [500, 80] }]);
  });

  it("keeps the strokes where they were drawn on a wider pad, and gives the picture of all of them", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    draw([[60, 40], [340, 90]]);
    resizeTo(571);
    expect(lines).toEqual([{ from: [60, 40], to: [340, 90] }]);
    draw([[400, 60], [500, 80]]);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-2");
  });

  it("makes the ink smaller only where a narrower pad would cut it, and draws on under the finger", () => {
    render(<SignaturePad mode="drawn" />);
    resizeTo(600);
    draw([[100, 50], [597.5, 100]]);
    resizeTo(300);
    expect(lines).toEqual([{ from: [50, 25], to: [298.75, 50] }]);
    draw([[20, 30], [40, 60]]);
    expect(lines.at(-1)).toEqual({ from: [20, 30], to: [40, 60] });
    resizeTo(600);
    expect(lines).toEqual([{ from: [100, 50], to: [597.5, 100] }, { from: [40, 60], to: [80, 120] }]);
  });

  it("leaves ink that fits as large as it was drawn on a narrower pad", () => {
    render(<SignaturePad mode="drawn" />);
    resizeTo(600);
    draw([[20, 50], [200, 100]]);
    resizeTo(300);
    expect(lines).toEqual([{ from: [20, 50], to: [200, 100] }]);
  });

  it("tells nothing of a changed width: the strokes are the same signature", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    draw([[60, 40], [120, 90]]);
    onChange.mockClear();
    resizeTo(571);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("gives what was drawn when the system takes the touch away", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    pointer("pointerDown", 60, 40);
    pointer("pointerMove", 120, 90);
    pointer("pointerCancel", 120, 90);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-1");
  });

  it("follows the touch that signs and leaves out the hand that rests, whichever came first", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    // The hand first, moving a little, then the finger.
    pointer("pointerDown", 300, 150);
    pointer("pointerMove", 304, 152);
    pointer("pointerDown", 60, 40, 2);
    pointer("pointerMove", 90, 60, 2);
    pointer("pointerMove", 330, 158);
    expect(lines).toEqual([{ from: [60, 40], to: [90, 60] }]);
    pointer("pointerUp", 90, 60, 2);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-1");
    // The hand still rests, and the next stroke of the finger is drawn.
    pointer("pointerDown", 100, 40, 3);
    pointer("pointerMove", 140, 60, 3);
    pointer("pointerUp", 140, 60, 3);
    expect(lines).toHaveLength(2);
    // The finger first, then the hand.
    pointer("pointerDown", 20, 20);
    pointer("pointerDown", 300, 150, 4);
    pointer("pointerMove", 302, 150, 4);
    pointer("pointerMove", 50, 30);
    pointer("pointerMove", 330, 150, 4);
    expect(lines.slice(2)).toEqual([{ from: [20, 20], to: [50, 30] }]);
  });

  it("takes a new touch after one whose end it was not told of", () => {
    render(<SignaturePad mode="drawn" />);
    pointer("pointerDown", 60, 40);
    pointer("pointerMove", 90, 50);
    draw([[200, 40], [230, 50]]);
    expect(lines.at(-1)).toEqual({ from: [200, 40], to: [230, 50] });
  });

  it("takes a dot or a finger that slipped for no signature, until the ink reaches far enough", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    draw([[60, 40], [70, 45]]);
    expect(onChange).toHaveBeenLastCalledWith(null);
    draw([[80, 40], [80, 45]]);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-2");
  });

  it("gives nothing for a touch that drew no line, and nothing once it is cleared", () => {
    const onChange = vi.fn();
    render(<SignaturePad mode="drawn" onChange={onChange} />);
    draw([[60, 40]]);
    expect(onChange.mock.calls.every(([value]) => value === null)).toBe(true);
    draw([[60, 40], [120, 90]]);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-1");
    fireEvent.click(screen.getByRole("button"));
    expect(onChange).toHaveBeenLastCalledWith(null);
    resizeTo(571);
    expect(lines).toEqual([]);
  });
});

describe("SignaturePad, typed", () => {
  it("draws the name in the middle of the pad as it stands, no wider than the pad", () => {
    const onChange = vi.fn();
    padWidth = 0;
    render(<SignaturePad mode="typed" typedName=" Claire Dubois " onChange={onChange} />);
    expect(onChange).toHaveBeenLastCalledWith(null);
    resizeTo(400);
    expect(texts).toEqual([{ text: "Claire Dubois", x: 200, maxWidth: 400 }]);
    expect(onChange).toHaveBeenLastCalledWith("data:lines-0");
  });
});
