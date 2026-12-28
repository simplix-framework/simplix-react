import { browserStorage } from "@simplix-react/headless/storage";
import type { DomainTranslationConfig } from "./domain-translations.js";
import {
  getDomainTranslationRegistry,
  onDomainTranslationsRegistered,
} from "./domain-translations.js";
import { I18nextAdapter } from "./i18next-adapter.js";
import type { TranslationResources } from "./i18next-adapter.js";
import type { ModuleTranslations } from "./module-translations.js";
import {
  getModuleTranslationRegistry,
  onModuleTranslationsRegistered,
} from "./module-translations.js";
import type { LocaleCode, LocaleConfig } from "./types.js";
import { DEFAULT_LOCALES } from "./utils/locale-config.js";

/** Merge module defaults beneath application-owned values without sharing their source objects. */
function applicationTranslations(
  defaults: Record<string, unknown>,
  overrides: Record<string, unknown>,
): Record<string, unknown> {
  const result = new Map(Object.entries(structuredClone(defaults)));
  for (const [key, value] of Object.entries(overrides)) {
    const current = result.get(key);
    result.set(key,
      value && typeof value === "object" && !Array.isArray(value) &&
      current && typeof current === "object" && !Array.isArray(current)
        ? applicationTranslations(current as Record<string, unknown>, value as Record<string, unknown>)
        : structuredClone(value),
    );
  }
  return Object.fromEntries(result);
}

/**
 * Configures the {@link createI18nConfig} factory function.
 */
export interface CreateI18nConfigOptions {
  /** Initial locale to activate (defaults to `"en"`). */
  defaultLocale?: LocaleCode;
  /** Fallback locale for missing translations (defaults to `"en"`). */
  fallbackLocale?: LocaleCode;
  /**
   * Supported locale configurations (defaults to {@link DEFAULT_LOCALES}).
   *
   * Accepts locale codes (`string`) or full {@link LocaleConfig} objects.
   * String codes are resolved against {@link DEFAULT_LOCALES}; unrecognized
   * codes produce a minimal config with the code as both `name` and `englishName`.
   */
  supportedLocales?: (LocaleCode | LocaleConfig)[];
  /** Language detection configuration. */
  detection?: {
    order: ("localStorage" | "navigator")[];
    /** localStorage key for persisting the selected locale (defaults to `"i18n:locale"`). */
    storageKey?: string;
  };
  /**
   * Eagerly imported application translations, typically from `import.meta.glob`.
   *
   * Keys should follow the pattern `/locales/{namespace}/{locale}.json`.
   */
  appTranslations?: Record<string, unknown>;
  /** Lazy-loadable module translation descriptors built via {@link buildModuleTranslations}. */
  moduleTranslations?: ModuleTranslations[];
  /** Enables i18next debug logging. */
  debug?: boolean;
}

/**
 * Represents the result of {@link createI18nConfig}.
 */
export interface I18nConfigResult {
  /** The configured i18next adapter instance. */
  adapter: I18nextAdapter;
  /**
   * Resolves when the application can be drawn: every translation of the language on screen has
   * arrived, and the other languages have too or were waited for two seconds (they are drawn when
   * they arrive). Rejects when a file of the language on screen did not arrive after three attempts.
   */
  i18nReady: Promise<void>;
  /**
   * The locale `detection` found (a stored choice or a browser language among the supported ones), or
   * `undefined` when it found none and the adapter started on `defaultLocale`. An app that learns a
   * better default later (a server's default language) moves to it only while this is `undefined`.
   */
  detectedLocale: LocaleCode | undefined;
}

/**
 * Creates and initializes an i18n configuration with an {@link I18nextAdapter}.
 *
 * Handles eager loading of app-level translations and lazy loading of module translations.
 * Returns both the adapter instance and a promise that resolves when initialization is complete.
 *
 * @param options - The i18n configuration options.
 * @returns An {@link I18nConfigResult} containing the adapter and a readiness promise.
 *
 * @example
 * ```ts
 * import { createI18nConfig } from "@simplix-react/i18n";
 *
 * const appTranslations = import.meta.glob("./locales/**\/*.json", { eager: true });
 *
 * const { adapter, i18nReady } = createI18nConfig({
 *   defaultLocale: "ko",
 *   appTranslations,
 * });
 *
 * await i18nReady;
 * adapter.t("common:greeting"); // "안녕하세요"
 * ```
 */
export function createI18nConfig(
  options: CreateI18nConfigOptions,
): I18nConfigResult {
  const {
    defaultLocale = "en",
    fallbackLocale = "en",
    supportedLocales: rawLocales = DEFAULT_LOCALES,
    detection,
    moduleTranslations = [],
    debug = false,
  } = options;

  const supportedLocales = rawLocales.map((locale) =>
    typeof locale === "string" ? resolveLocaleConfig(locale) : locale,
  );

  const supportedCodes = new Set(supportedLocales.map((l) => l.code));

  // Build initial resources from app translations (eager imports from Vite glob)
  const resources: TranslationResources = {};

  if (options.appTranslations) {
    for (const [filePath, content] of Object.entries(
      options.appTranslations,
    )) {
      const match = filePath.match(/\/locales\/(.+?)\/(\w+)\.json$/);
      if (!match) continue;

      const namespace = match[1]!;
      const locale = match[2]!;
      if (!resources[locale]) resources[locale] = {};
      const mod = content as Record<string, unknown>;
      resources[locale][namespace] = (mod.default ??
        mod) as Record<string, unknown>;
    }
  }

  const adapter = new I18nextAdapter({
    defaultLocale,
    fallbackLocale,
    locales: supportedLocales,
    resources: structuredClone(resources),
    debug,
  });

  const storageKey = detection?.storageKey ?? "i18n:locale";
  const detectedLocale = detection
    ? detectLocale(detection, supportedCodes)
    : undefined;

  // One file round per language of a module or a domain, so that a language that does not arrive
  // holds back nothing but itself.
  const moduleCatalogues = (mod: ModuleTranslations): Catalogue[] =>
    mod.locales.map((locale) => ({
      locale,
      failure: `createI18nConfig: failed to load module translations "${mod.namespace}"`,
      load: async () => {
        const translations = await mod.load(locale);
        for (const [componentPath, data] of Object.entries(translations)) {
          const namespace = `${mod.namespace}/${componentPath}`;
          const overrides = resources[locale]?.[namespace];
          adapter.addResources(locale, namespace,
            overrides ? applicationTranslations(data, overrides) : data,
          );
        }
      },
    }));

  const domainCatalogues = (config: DomainTranslationConfig): Catalogue[] =>
    Object.entries(config.locales).map(([locale, loader]) => ({
      locale,
      failure: `createI18nConfig: failed to load domain translations "${config.domain}"`,
      load: async () => {
        const mod = await loader();
        const json =
          (mod as Record<string, unknown>).default ?? (mod as unknown);
        for (const [key, data] of Object.entries(
          json as Record<string, unknown>,
        )) {
          adapter.addResources(
            locale,
            key === "enums" ? "enums" : `entity/${key}`,
            data as Record<string, unknown>,
          );
        }
      },
    }));

  const i18nReady = (async () => {
    await adapter.initialize(detectedLocale ?? defaultLocale);

    if (detection?.order.includes("localStorage")) {
      persistLocale(adapter, storageKey);
    }

    // Packages may evaluate — and therefore register — after this snapshot
    // (lazy bundles, inline requires). Subscribing keeps late registrations
    // loading into the active adapter instead of silently missing.
    const loadedModules = new Set<ModuleTranslations>();
    onModuleTranslationsRegistered((mod) => {
      if (loadedModules.has(mod)) return;
      loadedModules.add(mod);
      for (const catalogue of moduleCatalogues(mod)) void keepBringing(catalogue);
    });

    const loadedDomains = new Set<DomainTranslationConfig>();
    onDomainTranslationsRegistered((config) => {
      if (loadedDomains.has(config)) return;
      loadedDomains.add(config);
      for (const catalogue of domainCatalogues(config)) void keepBringing(catalogue);
    });

    const allModuleTranslations = [
      ...moduleTranslations,
      ...getModuleTranslationRegistry().values(),
    ];

    // Started together and awaited together. The first render waits on this promise, and over a
    // slow link (a dev server reached through a tunnel, a phone on a mobile network) loading the
    // registry one entry after another held a blank page for as long as the latencies summed to.
    const catalogues: Catalogue[] = [];
    for (const mod of allModuleTranslations) {
      if (loadedModules.has(mod)) continue;
      loadedModules.add(mod);
      catalogues.push(...moduleCatalogues(mod));
    }
    for (const [, config] of getDomainTranslationRegistry()) {
      if (loadedDomains.has(config)) continue;
      loadedDomains.add(config);
      catalogues.push(...domainCatalogues(config));
    }
    // The language on screen decides whether the application can be drawn. The others are waited
    // for a moment and drawn when they arrive: one file of a language nobody reads kept a whole
    // application from starting.
    const onScreen = adapter.locale;
    const needed = Promise.all(catalogues.filter(({ locale }) => locale === onScreen).map(bring));
    const others = Promise.all(catalogues.filter(({ locale }) => locale !== onScreen).map(keepBringing));
    await needed;
    await Promise.race([others, pause(OTHER_LANGUAGES_MS)]);
  })();

  return { adapter, i18nReady, detectedLocale };
}

/** The texts of one language of a module or a domain. */
interface Catalogue {
  readonly locale: LocaleCode;
  /** What the console is told when it did not arrive. */
  readonly failure: string;
  /** Loads the texts and hands them to the adapter. */
  readonly load: () => Promise<void>;
}

/** The waits before a file that did not arrive is asked for again, in milliseconds, before it counts as failed. */
const RETRY_DELAYS_MS = [500, 2_000] as const;
/** The wait between two rounds for a language the application stands without, in milliseconds. */
const LATER_MS = 30_000;
/** How long the start waits for the languages that are not on screen, in milliseconds. */
const OTHER_LANGUAGES_MS = 2_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Brings a language, asking again after a connection that broke off. */
async function bring({ load }: Catalogue): Promise<void> {
  for (const wait of RETRY_DELAYS_MS) {
    try {
      return await load();
    } catch {
      await pause(wait);
    }
  }
  return load();
}

/** Brings a language the application stands without: it is asked for until it arrives, and told once. */
async function keepBringing(catalogue: Catalogue): Promise<void> {
  for (let told = false; ; told = true) {
    try {
      return await bring(catalogue);
    } catch (error) {
      if (!told) console.error(catalogue.failure, error);
      await pause(LATER_MS);
    }
  }
}

const DEFAULT_LOCALE_MAP = new Map(
  DEFAULT_LOCALES.map((l) => [l.code, l]),
);

function resolveLocaleConfig(code: LocaleCode): LocaleConfig {
  return (
    DEFAULT_LOCALE_MAP.get(code) ?? {
      code,
      name: code,
      englishName: code,
    }
  );
}

function detectLocale(
  detection: NonNullable<CreateI18nConfigOptions["detection"]>,
  supportedCodes: Set<LocaleCode>,
): LocaleCode | undefined {
  const storageKey = detection.storageKey ?? "i18n:locale";

  for (const source of detection.order) {
    if (source === "localStorage") {
      const stored = browserStorage()?.getItem(storageKey);
      if (stored && supportedCodes.has(stored)) return stored;
    } else if (source === "navigator" && typeof navigator !== "undefined") {
      for (const lang of navigator.languages ?? []) {
        if (supportedCodes.has(lang)) return lang;
        const prefix = lang.split("-")[0]!;
        if (supportedCodes.has(prefix)) return prefix;
      }
    }
  }

  return undefined;
}

function persistLocale(adapter: I18nextAdapter, storageKey: string): void {
  // Where the browser refuses the storage the language is the reader's until the page is reloaded.
  adapter.onLocaleChange((locale) => browserStorage()?.setItem(storageKey, locale));
}
