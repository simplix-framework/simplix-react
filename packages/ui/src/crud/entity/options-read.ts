import { getHttpStatus } from "@simplix-react/api";

/**
 * Why the options of a picker or a filter could not be read: this account may not read the list
 * (`denied`), or the read failed (`failed`). An empty list is neither, and a control that draws
 * either as "no results" tells its reader that the record does not exist.
 */
export type OptionsUnread = "denied" | "failed";

/** The part of a query's result the judgement reads; a stub without it reads as answered. */
interface OptionsRead {
  readonly data?: unknown;
  readonly isError?: boolean;
  readonly error?: unknown;
}

/**
 * Judges the reads behind one picker.
 *
 * @param enabled - What the picker's `useEnabled` answered: false is an account that may not read the list
 * @param reads - The picker's reads; one that failed and holds no earlier answer leaves the list unread
 * @returns why the list is unread, or undefined where it was answered or is on its way
 */
export function optionsUnread(enabled: boolean, reads: readonly OptionsRead[]): OptionsUnread | undefined {
  if (!enabled) return "denied";
  const failed = reads.find((read) => read.isError && read.data === undefined);
  if (!failed) return undefined;
  return getHttpStatus(failed.error) === 403 ? "denied" : "failed";
}

/** Asks again for the reads that failed. */
export function retryOptions(reads: readonly OptionsRead[]): void {
  for (const read of reads) {
    if (read.isError) void (read as { refetch?: () => unknown }).refetch?.();
  }
}
