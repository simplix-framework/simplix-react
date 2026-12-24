import { describe, it, expect, beforeEach, vi } from "vitest";
import { createI18nConfig } from "../create-i18n-config.js";
import {
  buildModuleTranslations,
  registerModuleTranslations,
  getModuleTranslationRegistry,
} from "../module-translations.js";
import { DEFAULT_LOCALES, SUPPORTED_LOCALES } from "../utils/locale-config.js";

function clearModuleRegistry() {
  const registry = getModuleTranslationRegistry() as Map<string, unknown>;
  registry.clear();
}

describe("createI18nConfig", () => {
  it("returns adapter and i18nReady promise", () => {
    const result = createI18nConfig({});
    expect(result.adapter).toBeDefined();
    expect(result.i18nReady).toBeInstanceOf(Promise);
  });

  it("initializes adapter with defaultLocale", async () => {
    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "ko",
    });
    await i18nReady;
    expect(adapter.locale).toBe("ko");
  });

  it("uses 'en' as default when no locale specified", async () => {
    const { adapter, i18nReady } = createI18nConfig({});
    await i18nReady;
    expect(adapter.locale).toBe("en");
  });

  it("loads app translations from Vite glob pattern", async () => {
    const appTranslations = {
      "/locales/common/en.json": { default: { greeting: "Hello" } },
      "/locales/common/ko.json": { default: { greeting: "안녕하세요" } },
    };

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      appTranslations,
    });

    await i18nReady;
    expect(adapter.tn("common", "greeting")).toBe("Hello");
  });

  it("preserves application values over initial module defaults without mutating the source", async () => {
    const product = { field: { label: "Product label" }, productOnly: "Product only" };
    const original = structuredClone(product);
    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      appTranslations: { "/locales/product-override/features/en.json": { default: product } },
      moduleTranslations: [buildModuleTranslations({
        namespace: "product-override", locales: ["en"],
        components: { features: { en: async () => ({ default: { field: { label: "Module label", hint: "Module hint" }, moduleOnly: "Module only" } }) } },
      })],
    });
    await i18nReady;
    expect(adapter.tn("product-override/features", "field.label")).toBe("Product label");
    expect(adapter.tn("product-override/features", "field.hint")).toBe("Module hint");
    expect(adapter.tn("product-override/features", "productOnly")).toBe("Product only");
    expect(adapter.tn("product-override/features", "moduleOnly")).toBe("Module only");
    expect(product).toEqual(original);
  });

  it("preserves application values when module defaults arrive after initialization", async () => {
    const product = { field: { label: "Late product label" } };
    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      appTranslations: { "/locales/late-product-override/features/en.json": { default: product } },
    });
    await i18nReady;
    registerModuleTranslations(buildModuleTranslations({
      namespace: "late-product-override", locales: ["en"],
      components: { features: { en: async () => ({ default: { field: { label: "Late module label" }, loaded: "Module loaded" } }) } },
    }));
    await vi.waitFor(() => expect(adapter.tn("late-product-override/features", "loaded")).toBe("Module loaded"));
    expect(adapter.tn("late-product-override/features", "field.label")).toBe("Late product label");
    expect(product.field.label).toBe("Late product label");
  });

  it("handles app translations without default export wrapper", async () => {
    const appTranslations = {
      "/locales/common/en.json": { greeting: "Hi" },
    };

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      appTranslations,
    });

    await i18nReady;
    expect(adapter.tn("common", "greeting")).toBe("Hi");
  });

  it("skips files that don't match the locale path pattern", async () => {
    const appTranslations = {
      "/locales/common/en.json": { default: { greeting: "Hello" } },
      "/some/random/path.json": { default: { nope: "ignored" } },
    };

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      appTranslations,
    });

    await i18nReady;
    expect(adapter.tn("common", "greeting")).toBe("Hello");
  });

  it("loads module translations", async () => {
    const moduleTranslations = buildModuleTranslations({
      namespace: "dashboard",
      locales: ["en"],
      components: {
        header: {
          en: () =>
            Promise.resolve({ default: { title: "Dashboard Header" } }),
        },
      },
    });

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      moduleTranslations: [moduleTranslations],
    });

    await i18nReady;
    expect(adapter.tn("dashboard/header", "title")).toBe("Dashboard Header");
  });

  it("accepts custom supportedLocales", async () => {
    const customLocales = [
      {
        code: "fr",
        name: "Français",
        englishName: "French",
        direction: "ltr" as const,
        currency: "EUR",
      },
    ];

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "fr",
      supportedLocales: customLocales,
    });

    await i18nReady;
    expect(adapter.availableLocales).toEqual(["fr"]);
  });
});

describe("buildModuleTranslations", () => {
  it("returns namespace, locales, and load function", () => {
    const result = buildModuleTranslations({
      namespace: "orders",
      locales: ["en", "ko"],
      components: {},
    });

    expect(result.namespace).toBe("orders");
    expect(result.locales).toEqual(["en", "ko"]);
    expect(typeof result.load).toBe("function");
  });

  it("loads translations for a given locale", async () => {
    const result = buildModuleTranslations({
      namespace: "orders",
      locales: ["en"],
      components: {
        list: {
          en: () =>
            Promise.resolve({ default: { title: "Order List" } }),
        },
        detail: {
          en: () =>
            Promise.resolve({ default: { title: "Order Detail" } }),
        },
      },
    });

    const translations = await result.load("en");
    expect(translations.list).toEqual({ title: "Order List" });
    expect(translations.detail).toEqual({ title: "Order Detail" });
  });

  it("handles missing locale loader gracefully", async () => {
    const result = buildModuleTranslations({
      namespace: "orders",
      locales: ["en", "ko"],
      components: {
        list: {
          en: () =>
            Promise.resolve({ default: { title: "Order List" } }),
          // ko loader missing
        },
      },
    });

    const translations = await result.load("ko");
    // No "list" key since ko loader is missing
    expect(translations.list).toBeUndefined();
  });

  it("handles module without default export", async () => {
    const result = buildModuleTranslations({
      namespace: "orders",
      locales: ["en"],
      components: {
        list: {
          en: () =>
            Promise.resolve({ title: "Direct Export" } as unknown as {
              default: Record<string, unknown>;
            }),
        },
      },
    });

    const translations = await result.load("en");
    expect(translations.list).toBeDefined();
  });
});

describe("DEFAULT_LOCALES", () => {
  it("contains ko, en, and ja as the first three entries", () => {
    const codes = DEFAULT_LOCALES.map((l) => l.code);
    expect(codes.slice(0, 3)).toEqual(["ko", "en", "ja"]);
  });

  it("has correct structure for each locale", () => {
    for (const locale of DEFAULT_LOCALES) {
      expect(locale.code).toBeTruthy();
      expect(locale.name).toBeTruthy();
      expect(locale.englishName).toBeTruthy();
      expect(["ltr", "rtl"]).toContain(locale.direction);
      expect(locale.currency).toBeTruthy();
    }
  });
});

describe("SUPPORTED_LOCALES", () => {
  it("lists locale codes from DEFAULT_LOCALES", () => {
    expect(SUPPORTED_LOCALES).toEqual(DEFAULT_LOCALES.map((l) => l.code));
  });
});

describe("registerModuleTranslations", () => {
  beforeEach(() => {
    clearModuleRegistry();
  });

  it("registers module translations into the global registry", () => {
    const translations = buildModuleTranslations({
      namespace: "dashboard",
      locales: ["en"],
      components: {
        header: {
          en: () => Promise.resolve({ default: { title: "Header" } }),
        },
      },
    });

    registerModuleTranslations(translations);

    const registry = getModuleTranslationRegistry();
    expect(
      [...registry.values()].some((entry) => entry.namespace === "dashboard"),
    ).toBe(true);
  });

  it("keeps packages that share a namespace with different components", () => {
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en"],
        components: {
          native: { en: () => Promise.resolve({ default: { a: "1" } }) },
        },
      }),
    );
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en"],
        components: {
          "native-qr": { en: () => Promise.resolve({ default: { b: "2" } }) },
        },
      }),
    );

    const registry = getModuleTranslationRegistry();
    expect(registry.size).toBe(2);
  });

  it("replaces a re-registration of the same namespace and components", () => {
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en"],
        components: {
          native: { en: () => Promise.resolve({ default: { a: "1" } }) },
        },
      }),
    );
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en", "ko"],
        components: {
          native: {
            en: () => Promise.resolve({ default: { a: "1" } }),
            ko: () => Promise.resolve({ default: { a: "일" } }),
          },
        },
      }),
    );

    const registry = getModuleTranslationRegistry();
    expect(registry.size).toBe(1);
    expect([...registry.values()][0]!.locales).toEqual(["en", "ko"]);
  });

  it("loads every same-namespace package through createI18nConfig", async () => {
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en"],
        components: {
          native: {
            en: () => Promise.resolve({ default: { hello: "Native" } }),
          },
        },
      }),
    );
    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "simplix",
        locales: ["en"],
        components: {
          "native-qr": {
            en: () => Promise.resolve({ default: { hello: "Qr" } }),
          },
        },
      }),
    );

    const { adapter, i18nReady } = createI18nConfig({ defaultLocale: "en" });
    await i18nReady;

    expect(adapter.tn("simplix/native", "hello")).toBe("Native");
    expect(adapter.tn("simplix/native-qr", "hello")).toBe("Qr");
  });

  it("loads translations registered after initialization", async () => {
    const { adapter, i18nReady } = createI18nConfig({ defaultLocale: "en" });
    await i18nReady;

    registerModuleTranslations(
      buildModuleTranslations({
        namespace: "late-mod",
        locales: ["en"],
        components: {
          page: {
            en: () => Promise.resolve({ default: { title: "Late" } }),
          },
        },
      }),
    );

    await vi.waitFor(() => {
      expect(adapter.tn("late-mod/page", "title")).toBe("Late");
    });
  });

  it("overwrites duplicate namespace registrations", () => {
    registerModuleTranslations(
      buildModuleTranslations({ namespace: "dashboard", locales: ["en"], components: {} }),
    );
    registerModuleTranslations(
      buildModuleTranslations({ namespace: "dashboard", locales: ["en", "ko"], components: {} }),
    );

    const registry = getModuleTranslationRegistry();
    expect(registry.size).toBe(1);
    expect(registry.get("dashboard")!.locales).toEqual(["en", "ko"]);
  });

  it("loads registry-based module translations via createI18nConfig", async () => {
    const translations = buildModuleTranslations({
      namespace: "settings",
      locales: ["en"],
      components: {
        general: {
          en: () => Promise.resolve({ default: { title: "General Settings" } }),
        },
      },
    });

    registerModuleTranslations(translations);

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
    });

    await i18nReady;
    expect(adapter.tn("settings/general", "title")).toBe("General Settings");
  });

  it("merges explicit and registry-based module translations", async () => {
    const explicitTranslations = buildModuleTranslations({
      namespace: "explicit-mod",
      locales: ["en"],
      components: {
        page: {
          en: () => Promise.resolve({ default: { title: "Explicit" } }),
        },
      },
    });

    const registryTranslations = buildModuleTranslations({
      namespace: "registry-mod",
      locales: ["en"],
      components: {
        page: {
          en: () => Promise.resolve({ default: { title: "Registry" } }),
        },
      },
    });

    registerModuleTranslations(registryTranslations);

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      moduleTranslations: [explicitTranslations],
    });

    await i18nReady;
    expect(adapter.tn("explicit-mod/page", "title")).toBe("Explicit");
    expect(adapter.tn("registry-mod/page", "title")).toBe("Registry");
  });
});

describe("detection", () => {
  const storageMap = new Map<string, string>();

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => storageMap.set(key, value),
      removeItem: (key: string) => storageMap.delete(key),
    });
    vi.stubGlobal("navigator", { languages: ["en-US", "en"] });
  });

  it("initializes with locale from localStorage", async () => {
    storageMap.set("i18n:locale", "ko");

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["localStorage", "navigator"] },
    });

    await i18nReady;
    expect(adapter.locale).toBe("ko");
  });

  it("starts, and changes the language, in a browser whose storage throws when its name is read", async () => {
    const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });
    try {
      const { adapter, i18nReady } = createI18nConfig({
        defaultLocale: "ko",
        detection: { order: ["localStorage", "navigator"] },
      });
      await i18nReady;
      expect(adapter.locale).toBe("en");
      await adapter.setLocale("ja");
      expect(adapter.locale).toBe("ja");
    } finally {
      if (own) Object.defineProperty(globalThis, "localStorage", own);
    }
  });

  it("changes the language where the storage refuses the write", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      },
    });
    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "ko",
      detection: { order: ["localStorage"] },
    });
    await i18nReady;
    await adapter.setLocale("ja");
    expect(adapter.locale).toBe("ja");
  });

  it("persists locale to localStorage on setLocale", async () => {
    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["localStorage", "navigator"] },
    });

    await i18nReady;
    await adapter.setLocale("ja");
    expect(storageMap.get("i18n:locale")).toBe("ja");
  });

  it("ignores unsupported locale in localStorage and falls back to defaultLocale", async () => {
    storageMap.set("i18n:locale", "xx-FAKE");

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["localStorage", "navigator"] },
    });

    await i18nReady;
    expect(adapter.locale).toBe("en");
  });

  it("detects locale from navigator.languages", async () => {
    vi.stubGlobal("navigator", { languages: ["ja", "en"] });

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["navigator"] },
    });

    await i18nReady;
    expect(adapter.locale).toBe("ja");
  });

  it("matches navigator language by prefix (e.g. ko-KR → ko)", async () => {
    vi.stubGlobal("navigator", { languages: ["ko-KR", "en-US"] });

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["navigator"] },
    });

    await i18nReady;
    expect(adapter.locale).toBe("ko");
  });

  it("returns the locale it detected", () => {
    vi.stubGlobal("navigator", { languages: ["ja", "en"] });

    const { detectedLocale } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["navigator"] },
    });

    expect(detectedLocale).toBe("ja");
  });

  it("returns no detected locale when neither the store nor the browser names a supported one", async () => {
    storageMap.set("i18n:locale", "xx-FAKE");
    vi.stubGlobal("navigator", { languages: ["fr-FR", "fr"] });

    const { adapter, i18nReady, detectedLocale } = createI18nConfig({
      defaultLocale: "en",
      supportedLocales: ["en", "ko", "ja"],
      detection: { order: ["localStorage", "navigator"] },
    });

    await i18nReady;
    expect(detectedLocale).toBeUndefined();
    expect(adapter.locale).toBe("en");
  });

  it("uses custom storageKey", async () => {
    storageMap.set("app:lang", "ja");

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["localStorage"], storageKey: "app:lang" },
    });

    await i18nReady;
    expect(adapter.locale).toBe("ja");

    await adapter.setLocale("ko");
    expect(storageMap.get("app:lang")).toBe("ko");
  });

  it("localStorage takes priority over navigator when listed first", async () => {
    storageMap.set("i18n:locale", "ja");
    vi.stubGlobal("navigator", { languages: ["ko"] });

    const { adapter, i18nReady } = createI18nConfig({
      defaultLocale: "en",
      detection: { order: ["localStorage", "navigator"] },
    });

    await i18nReady;
    expect(adapter.locale).toBe("ja");
  });
});
