import { useEffect, useMemo, useState } from 'react'
import type { Value } from 'platejs'
import { useTranslation } from '@simplix-react/i18n/react'

import { Skeleton } from '../../base/display/skeleton'
import { Stack } from '../../primitives/stack'
import { createLazyData } from '../../utils/lazy-data'
import { parsePlateValue } from '../shared/plate-editor-helpers'

export { plateValueToText } from '../shared/plate-editor-helpers'

export type PlateViewerVariant = 'basic' | 'standard' | 'advanced'

export interface PlateViewerProps {
  /** Persisted editor value: the serialized JSON string (or plain text), or a parsed value. */
  value: string | Value | null | undefined
  /** Plugin set matching the editor variant the value was authored with. */
  variant?: PlateViewerVariant
  className?: string
}

// Shared by every viewer of the page and asked for again after a load that failed: `React.lazy`
// keeps a failure for good and throws it, which took the whole screen down over one document.
const viewer = createLazyData(() => import('./plate-viewer-impl'))

/**
 * Loads the renderer ahead of the first document, for a screen that knows one is about to be opened.
 * It never rejects: a load that failed is asked for again by the viewer itself.
 */
export function preloadPlateViewer(): Promise<void> {
  return viewer.load().then(
    () => undefined,
    () => undefined,
  )
}

/**
 * Read-only renderer for persisted plate editor content (detail panels,
 * previews). Renders without toolbar, border, or minimum height; plain-text
 * values render as one paragraph per line.
 *
 * The Plate runtime is heavy, so the actual renderer is code-split and loads
 * on first mount - screens without rich-text content never fetch it. Until it
 * has arrived the viewer draws a busy placeholder (`aria-busy="true"`), which a
 * caller that measures the content waits for; {@link preloadPlateViewer} loads it
 * ahead. When the renderer could not be fetched, the words of the value are drawn
 * without their formatting while it is asked for again.
 */
export function PlateViewer(props: PlateViewerProps) {
  const loaded = viewer.useData()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (loaded) return
    let standing = true
    // The load `useData` started, shared: this asks for nothing of its own.
    viewer.load().catch(() => {
      if (standing) setFailed(true)
    })
    return () => {
      standing = false
    }
  }, [loaded])

  if (loaded) return <loaded.PlateViewerImpl {...props} />
  return failed ? <PlateViewerWords {...props} /> : <PlateViewerWaiting className={props.className} />
}

/** The place of a value whose renderer is on its way: a few lines, read as one busy status. */
function PlateViewerWaiting({ className }: { className?: string }) {
  const { t } = useTranslation('simplix/ui')
  return (
    <Stack gap="sm" className={className} role="status" aria-busy="true" aria-label={t('common.loading')}>
      <Skeleton aria-hidden className="h-4 w-full" />
      <Skeleton aria-hidden className="h-4 w-full" />
      <Skeleton aria-hidden className="h-4 w-2/3" />
    </Stack>
  )
}

/**
 * The words under a node exactly as they were written: the runs of one line are joined with nothing
 * between them (a word that is bold in part stays one word), and each block inside it is a line.
 */
function wordsOf(node: unknown): string {
  const { text, children } = (node ?? {}) as { text?: unknown; children?: unknown }
  if (typeof text === 'string') return text
  if (!Array.isArray(children)) return ''
  const inline = children.some((child: unknown) => typeof (child as { text?: unknown } | null)?.text === 'string')
  return children.map(wordsOf).join(inline ? '' : '\n')
}

/** The words of a value without their formatting, one paragraph for each block that holds any. */
function PlateViewerWords({ value, className }: PlateViewerProps) {
  const blocks = useMemo(() => {
    const nodes = typeof value === 'string' || value == null ? parsePlateValue(value, []) : value
    return nodes.map(wordsOf).filter((text) => text.trim() !== '')
  }, [value])
  return (
    <Stack gap="sm" className={className}>
      {blocks.map((text, index) => (
        <p key={index} className="whitespace-pre-line">
          {text}
        </p>
      ))}
    </Stack>
  )
}
