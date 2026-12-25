import { useEffect, useState } from "react";
import { useTranslation } from "@simplix-react/i18n/react";

/**
 * How long a reader stops typing before the list is told. It is longer than the pause a server
 * search waits before it asks, so a list still to be asked for says that it is loading by then.
 */
export const SEARCHED_LIST_PAUSE_MS = 700;

/** Props for {@link SearchedListStatus}. */
export interface SearchedListStatusProps {
  /** What the reader typed; a list nobody searched is not counted. */
  readonly query: string;
  /** How many rows the list draws. */
  readonly count: number;
  /** The sentence the list draws where it holds none. */
  readonly none: string;
  /** The rows are not the answer to `query` yet, or could not be read: nothing is said of them. */
  readonly unanswered?: boolean;
}

/**
 * Tells a screen reader what a typed search left in an open list: how many rows, or the list's own
 * sentence for none. A reader of the screen sees the rows go; one who listens hears it here, once
 * they stop typing. It is mounted with the list, ahead of its first words, since a live region that
 * arrives with its text is not read out.
 */
export function SearchedListStatus({ query, count, none, unanswered = false }: SearchedListStatusProps) {
  const { t } = useTranslation("simplix/ui");
  const [spoken, setSpoken] = useState("");
  const searched = query.trim() !== "";
  const words = unanswered ? "" : count === 0 ? none : searched ? t("field.listedCount", { count }) : "";

  useEffect(() => {
    // Emptied at each key, so the same count is told again after the next pause.
    setSpoken("");
    if (words === "") return undefined;
    const timer = setTimeout(() => setSpoken(words), SEARCHED_LIST_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query, words]);

  return (
    <span role="status" className="sr-only">
      {spoken}
    </span>
  );
}
