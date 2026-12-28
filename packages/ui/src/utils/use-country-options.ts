import { type ComponentType, useMemo } from "react";
import { useLocale } from "@simplix-react/i18n/react";

import { createLazyData } from "./lazy-data";

export interface CountryOption {
  code: string;
  localName: string;
  englishName: string;
  Flag: ComponentType<{ className?: string }>;
}

interface CountryData {
  countries: readonly string[];
  flags: Record<string, ComponentType<{ className?: string }> | undefined>;
}

const countryData = createLazyData<CountryData>(() =>
  Promise.all([import("country-flag-icons"), import("country-flag-icons/react/3x2")]).then(([{ countries }, flags]) => ({
    countries,
    flags: flags as unknown as CountryData["flags"],
  })),
);

/**
 * Country options (ISO code, localized/English names, flag component) for
 * pickers and display cells. A code the browser names in neither language is left out.
 *
 * The flag component catalog is a large payload, so it loads lazily: the hook
 * returns an empty list until the data arrives, then re-renders with the full
 * set. Callers already tolerate an empty options list (async-options gating).
 */
export function useCountryOptions(): CountryOption[] {
  const locale = useLocale();
  const data = countryData.useData();

  return useMemo(() => {
    if (!data) return [];
    const localDisplayNames = new Intl.DisplayNames([locale], { type: "region" });
    const englishDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });

    const options: CountryOption[] = [];
    for (const code of data.countries) {
      const Flag = data.flags[code];
      if (!Flag) continue;

      const englishName = englishDisplayNames.of(code) ?? code;
      const named = localDisplayNames.of(code) ?? code;
      const localName = named === code ? englishName : named;
      // The flag catalog holds codes a browser has no name for (XC, XO), which it names by the code
      // itself. A reader cannot tell what "XC" is, so it is not offered.
      if (localName === code) continue;
      options.push({ code, localName, englishName, Flag });
    }

    return options.sort((a, b) => a.localName.localeCompare(b.localName, locale));
  }, [locale, data]);
}
