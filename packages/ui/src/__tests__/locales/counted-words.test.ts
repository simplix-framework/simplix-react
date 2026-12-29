import { beforeAll, describe, expect, it } from "vitest";
import { I18nextAdapter } from "@simplix-react/i18n";

import en from "../../locales/en.json";
import ja from "../../locales/ja.json";
import ko from "../../locales/ko.json";

/** English writes one of a thing by its singular; Korean and Japanese have one form for every number. */
const adapters = {} as Record<"en" | "ko" | "ja", I18nextAdapter>;
beforeAll(async () => {
  for (const locale of ["en", "ko", "ja"] as const) {
    adapters[locale] = new I18nextAdapter({ defaultLocale: locale, fallbackLocale: locale, resources: { en: { "simplix/ui": en }, ko: { "simplix/ui": ko }, ja: { "simplix/ui": ja } } });
    await adapters[locale].initialize();
  }
});

const said = (locale: "en" | "ko" | "ja", key: string, count?: number) => adapters[locale].t(`simplix/ui:${key}`, count === undefined ? undefined : { count });

describe("a counted word", () => {
  it("of the date range picker's summary", () => {
    expect([1, 2, 1200].map((count) => said("en", "date.daysCount", count))).toEqual(["1 day", "2 days", "1,200 days"]);
    expect([said("ko", "date.daysCount", 1), said("ja", "date.daysCount", 1)]).toEqual(["1일", "1日間"]);
  });

  it("of a number's unit, which stays the plural where no count is handed", () => {
    expect([said("en", "unit.days", 1), said("en", "unit.days", 0), said("en", "unit.days")]).toEqual(["day", "days", "days"]);
    expect([said("en", "unit.persons", 1), said("en", "unit.persons", 5), said("en", "unit.persons")]).toEqual(["person", "persons", "persons"]);
    expect([said("ko", "unit.persons", 1), said("ja", "unit.days", 1)]).toEqual([ko.unit.persons, ja.unit.days]);
  });
});
