// Types
export type {
  LocaleCode,
  LocaleConfig,
  TranslationValues,
  DateTimeStyle,
  NumberFormatStyle,
  TextDirection,
  PluralForms,
  DateTimeFormatOptions,
  NumberFormatOptions,
  LocaleInfo,
  TranslationNamespace,
  TranslationLoadState,
} from "./types.js";

export {
  DATE_TIME_STYLES,
  NUMBER_FORMAT_STYLES,
  TEXT_DIRECTIONS,
  TRANSLATION_LOAD_STATES,
} from "./types.js";

// Adapter interface
export type { II18nAdapter } from "./adapter.js";

// I18next implementation
export { I18nextAdapter } from "./i18next-adapter.js";
export type {
  TranslationResources,
  I18nextAdapterOptions,
} from "./i18next-adapter.js";

// Utilities
export {
  buildModuleTranslations,
  registerModuleTranslations,
} from "./module-translations.js";
export type {
  ComponentTranslations,
  BuildModuleTranslationsOptions,
  ModuleTranslations,
} from "./module-translations.js";

export { createI18nConfig } from "./create-i18n-config.js";
export type {
  CreateI18nConfigOptions,
  I18nConfigResult,
} from "./create-i18n-config.js";

// Domain translations
export { registerDomainTranslations } from "./domain-translations.js";
export type { DomainTranslationConfig } from "./domain-translations.js";

// Locale config
export { DEFAULT_LOCALES, SUPPORTED_LOCALES } from "./utils/locale-config.js";

// DateTime formatting utilities (locale/timezone-aware Intl wrappers)
export {
  formatDate,
  formatTime,
  formatDateTime,
  formatRelative,
  toBCP47Locale,
  clearFormatterCaches,
} from "./datetime.js";
export type {
  DateInput,
  FormatDateOptions,
  FormatTimeOptions,
  FormatDateTimeOptions,
} from "./datetime.js";

// ── Application locale, figures and Korean particles ──
export { DEFAULT_FALLBACK_LOCALE, configureFallbackLocale, getFallbackLocale, useFallbackLocale } from "./app/app-locale.js";
export { byteSize } from "./app/byte-size.js";
export {
  KOREAN_PARTICLE_FORMAT,
  KOREAN_PARTICLE_NAMES,
  KOREAN_PARTICLES,
  formatKoreanParticle,
  koreanParticle,
  localeParticle,
} from "./app/korean-particle.js";
export type { KoreanParticle } from "./app/korean-particle.js";
export { listSeparator } from "./app/list-separator.js";
export { messageLength } from "./app/message-length.js";
export type { MessageLength } from "./app/message-length.js";
export { unitAmount } from "./app/unit-amount.js";
export { i18nBaseValue, i18nFallbackText, seedI18nDefaults, someLanguageFilled } from "./app/i18n-seed.js";
