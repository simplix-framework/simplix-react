
import { type FocusEvent, type KeyboardEvent, type RefObject, useCallback, useLayoutEffect, useRef } from 'react'

/** The buttons of a toolbar the keyboard can stand on. */
const stopsOf = (bar: HTMLElement) => [...bar.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]

/** What a toolbar's element takes to be one stop of Tab. */
export interface ToolbarStop {
  readonly ref: RefObject<HTMLDivElement | null>
  readonly onFocus: (event: FocusEvent<HTMLDivElement>) => void
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
}

/**
 * Makes a toolbar one stop of Tab, with the arrow keys, Home and End between its buttons, as a toolbar is used everywhere.
 * Each button was a stop of its own, up to thirty of them between a field and the text. Tab comes back to the button the
 * reader used last. The buttons are found in the element, so a toolbar takes any that is drawn in it.
 */
export function useToolbarStop(orientation: 'horizontal' | 'vertical' = 'horizontal'): ToolbarStop {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef<Element | null>(null)

  const settle = useCallback(() => {
    const stops = ref.current ? stopsOf(ref.current) : []
    const stop = stops.find((one) => one === last.current) ?? stops[0]
    for (const one of stops) one.tabIndex = one === stop ? 0 : -1
  }, [])
  // At every drawing: a button may have come, gone or been closed.
  useLayoutEffect(settle)

  const onFocus = useCallback(
    ({ currentTarget, target }: FocusEvent<HTMLDivElement>) => {
      // The focus in the menu of a button, which is drawn elsewhere, comes up here through React as well.
      if (!currentTarget.contains(target)) return
      last.current = target
      settle()
    },
    [settle]
  )

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const stops = stopsOf(event.currentTarget)
      // The menu of a button is drawn elsewhere on the page, and its keys come up here through React alone.
      const at = stops.findIndex((one) => one === event.target)
      if (at === -1) return
      const [back, on] = orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
      const to = { [back]: at - 1, [on]: at + 1, Home: 0, End: stops.length - 1 }[event.key]
      if (to === undefined) return
      event.preventDefault()
      stops[(to + stops.length) % stops.length]?.focus()
    },
    [orientation]
  )

  return { ref, onFocus, onKeyDown }
}
