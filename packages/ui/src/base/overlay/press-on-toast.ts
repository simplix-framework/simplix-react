/** Where the messages of an action stand: over every overlay, and outside each of them. */
const TOASTS = '[data-slot="toast-container"]';

/**
 * Keeps an overlay open when the press outside it is on a toast. A toast is drawn over an open dialog or
 * sheet and outside its content, so Radix read the press that puts the toast away as a press beside the
 * dialog and closed the dialog with it, and what was typed there went too.
 *
 * @param event Radix's `interactOutside` event, whose target is what was pressed
 */
export function keepOpenForToast(event: { readonly target: EventTarget | null; preventDefault(): void }): void {
  if (event.target instanceof Element && event.target.closest(TOASTS)) event.preventDefault();
}
