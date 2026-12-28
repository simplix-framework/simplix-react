import { describe, expect, it } from "vitest";

import { listSeparator } from "../app/list-separator.js";

describe("listSeparator", () => {
  it("writes an ideographic comma in Japanese and Chinese, whatever their region", () => {
    expect(["ja", "ja-JP", "JA_jp", "zh", "zh-Hant-TW"].map(listSeparator)).toEqual(Array(5).fill("\u3001"));
  });

  it("writes a comma and a space in every other language, and where none is known", () => {
    expect(["ko", "en-US", "de", "jam", "", undefined].map(listSeparator)).toEqual(Array(6).fill(", "));
  });
});
