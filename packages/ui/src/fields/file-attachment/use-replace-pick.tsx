import { useRef, type ReactNode } from 'react'

/**
 * The chooser a field opens to put another file in the place of a refused one.
 *
 * @param accept - The chooser's filter, as the field's own picker has it
 * @param onPick - Told the row and the file chosen for its place
 * @returns `open` for the row's button, and the input the field draws
 */
export function useReplacePick(
  accept: string | undefined,
  onPick: (localId: string, file: File) => void,
): { open: (localId: string) => void; input: ReactNode } {
  const input = useRef<HTMLInputElement>(null)
  const row = useRef<string | null>(null)
  return {
    open: (localId) => {
      row.current = localId
      input.current?.click()
    },
    input: (
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        data-replace-file=""
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          const localId = row.current
          row.current = null
          if (file && localId) onPick(localId, file)
          // The same file chosen again has to be told again.
          event.target.value = ''
        }}
      />
    ),
  }
}
