/**
 * The ids of what describes a control as one `aria-describedby`, in the order they are read.
 *
 * @param ids the ids, each left out where it is empty
 * @returns the ids, or `undefined` where nothing describes the control: an id nobody drew is not named
 */
export function describedByIds(...ids: readonly (string | false | null | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}
