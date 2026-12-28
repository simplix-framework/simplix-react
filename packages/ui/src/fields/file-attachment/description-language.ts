import type { LocaleCode, LocaleConfig } from '@simplix-react/i18n'

/**
 * The language a file's description is first edited in: the language the form edits in, else the
 * first language offered, else English. The description dialog opens on it.
 */
export function descriptionLanguageOf(selected: LocaleCode | undefined, languages: readonly LocaleConfig[] | undefined): LocaleCode {
  return selected ?? (languages?.[0]?.code as LocaleCode | undefined) ?? ('en' as LocaleCode)
}

/**
 * The description a file's row shows. A row is read and not edited, and it has no language control
 * of its own, so it speaks the reader's language: the description of the screen's language; when
 * that language holds none, the description of the language the form edits in, so a text just typed
 * in that language alone is seen on the row; and when neither holds one, the first language offered
 * that does, then any language the file is described in. A blank text is no description.
 *
 * @param descriptionI18n - The file's description per language.
 * @param readerLanguage - The language of the screen (`useTranslation().locale`).
 * @param editLanguage - The language the form edits in (see {@link descriptionLanguageOf}).
 * @param languages - The languages the field offers, in their order.
 */
export function shownDescription(
  descriptionI18n: Readonly<Record<string, string | undefined>> | undefined,
  readerLanguage: string,
  editLanguage: string,
  languages?: readonly LocaleConfig[],
): string | undefined {
  if (!descriptionI18n) return undefined
  const order = [readerLanguage, editLanguage, ...(languages ?? []).map((language) => language.code), ...Object.keys(descriptionI18n)]
  for (const code of order) {
    const text = descriptionI18n[code]
    if (text !== undefined && text.trim() !== '') return text
  }
  return undefined
}
