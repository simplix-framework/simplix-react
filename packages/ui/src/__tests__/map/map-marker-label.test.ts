import { describe, expect, it } from "vitest";

import { placeMarkerLabels } from "../../base/map/map-marker-label";

const area = { left: 0, top: 0, right: 500, bottom: 400 };
const pinAt = (left: number, top: number) => ({ left, top, right: left + 36, bottom: top + 45 });

describe("placeMarkerLabels", () => {
  it("puts a label below its pin when nothing is in the way", () => {
    const [result] = placeMarkerLabels([{ pin: pinAt(100, 100), width: 40, height: 16 }], [], area);
    expect(result!.placement).toBe("bottom");
    expect(result!.rect).toEqual({ left: 98, top: 147, right: 138, bottom: 163 });
  });

  it("moves a label to the right when below would cover another pin", () => {
    const results = placeMarkerLabels(
      [
        { pin: pinAt(100, 100), width: 67, height: 16 },
        { pin: pinAt(110, 140), width: 40, height: 16 },
      ],
      [],
      area,
    );
    expect(results[0]!.placement).toBe("right");
    expect(results[0]!.rect.left).toBe(138);
    expect(results[1]!.placement).toBe("bottom");
  });

  it("keeps a label off the map's controls and inside the map", () => {
    // Below runs into the controls, the right is taken by them too, the left leaves the map: above stays.
    const controls = { left: 0, top: 118, right: 200, bottom: 240 };
    const [result] = placeMarkerLabels([{ pin: pinAt(40, 90), width: 60, height: 16 }], [controls], area);
    expect(result!.placement).toBe("top");
  });

  it("keeps a later label off an earlier one", () => {
    const results = placeMarkerLabels(
      [
        { pin: pinAt(100, 100), width: 80, height: 16 },
        { pin: pinAt(150, 100), width: 80, height: 16 },
      ],
      [],
      area,
    );
    expect(results[0]!.placement).toBe("bottom");
    // Below its pin the second label would run into the first one.
    expect(results[1]!.placement).toBe("right");
  });

  it("leaves a label below its pin when no side is clear", () => {
    const wall = { left: 0, top: 0, right: 500, bottom: 400 };
    const [result] = placeMarkerLabels([{ pin: pinAt(100, 100), width: 40, height: 16 }], [wall], area);
    expect(result!.placement).toBe("bottom");
  });
});
