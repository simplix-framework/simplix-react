import type { FileFieldConfig } from './types'

/** The types a field takes, by the endings a reader knows (`PDF · JPG`); empty where it names none. */
export function takenTypes(config: FileFieldConfig): string {
  const names = config.allowedExtensions?.length
    ? config.allowedExtensions
    : (config.allowedMimeTypes ?? []).filter((mime) => !mime.endsWith('/*')).map((mime) => mime.split('/').pop() ?? mime)
  return [...new Set(names.map((name) => name.toUpperCase().replace(/^JPEG$/, 'JPG')))].join(' · ')
}
