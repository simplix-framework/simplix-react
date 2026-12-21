import type { LocaleCode, LocaleConfig } from '@simplix-react/i18n'

/**
 * The language a file's description is shown and first edited in: the language the form edits in,
 * else the first language offered, else English. The description dialog opens on it and a file's
 * row shows the description of it, so the row shows what the dialog saved.
 */
export function descriptionLanguageOf(selected: LocaleCode | undefined, languages: readonly LocaleConfig[] | undefined): LocaleCode {
  return selected ?? (languages?.[0]?.code as LocaleCode | undefined) ?? ('en' as LocaleCode)
}
