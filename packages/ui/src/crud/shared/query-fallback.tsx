import { useTranslation } from "@simplix-react/i18n/react";
import { useCallback, useContext, useState, useEffect, type ReactNode } from "react";

import { Button } from "../../base/controls/button";
import { ConfirmDialog } from "./confirm-dialog";
import { EmptyState } from "./empty-state";
import { QueryFallbackPaneContext } from "./query-fallback-pane";
import { slotAttributes } from "../../design/slot-style";
import {
  queryFallbackLoadingStyle,
  queryFallbackSpinnerStyle,
} from "./query-fallback.style";

/** Props for the {@link QueryFallback} component. */
export interface QueryFallbackProps {
  /** Whether the query is currently loading. */
  isLoading: boolean;
  /**
   * Whether the read failed. A failed read says that it failed, and is never reported as a record
   * that does not exist: the not-found text and the not-found dialog are for a read that answered.
   */
  isError?: boolean;
  /** Reads again. Given with `isError`, the failure offers "Try again" (`common.retry`). */
  onRetry?: () => void;
  /** Message to display when data is not found. Without it the state says that the data is gone and may have been deleted. */
  notFoundMessage?: string;
  /** Callback invoked when data is confirmed not found (loading complete, no data). */
  onNotFound?: () => void;
}

/**
 * Fallback component for query loading and not-found states.
 *
 * When `onNotFound` is provided, displays a dialog informing the user that
 * the data was not found. Clicking confirm triggers `onNotFound` (typically
 * closing the detail panel and returning to the list).
 *
 * A read that failed (`isError`) is a third state: it says that the data could not be loaded and,
 * where `onRetry` is given, offers to read again, so a lost connection is not told as a deleted
 * record and the reader is not left to reload the page.
 *
 * A fallback that stands in the place of a whole pane is drawn by the pane's own component where the
 * host named one ({@link QueryFallbackPaneProvider}), so the pane keeps its title and its way out.
 *
 * @example
 * ```tsx
 * const { data, isLoading, isError, refetch } = useGet(id);
 * if (isLoading || !data) {
 *   return <QueryFallback isLoading={isLoading} isError={isError} onRetry={() => void refetch()} notFoundMessage="Pet not found." onNotFound={onClose} />;
 * }
 * ```
 */
export function QueryFallback({
  isLoading,
  isError = false,
  onRetry,
  notFoundMessage,
  onNotFound,
}: QueryFallbackProps): ReactNode {
  const { t } = useTranslation("simplix/ui");
  const Pane = useContext(QueryFallbackPaneContext);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isError && onNotFound) setDialogOpen(true);
  }, [isLoading, isError, onNotFound]);

  const handleNotFoundConfirm = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("id");
    url.searchParams.delete("mode");
    window.history.replaceState(null, "", url.pathname + url.search);
    onNotFound?.();
  }, [onNotFound]);

  // A caller that names what to do about a missing record (`onNotFound`) is asked in the dialog below.
  if (Pane && !onNotFound) return <Pane isLoading={isLoading} isError={isError} onRetry={onRetry} notFoundMessage={notFoundMessage} />;

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center" {...slotAttributes(queryFallbackLoadingStyle, {})}>
        <span className="h-6 w-6" {...slotAttributes(queryFallbackSpinnerStyle, {})} />
      </div>
    );
  }

  // A failed read is told as a failure, with the way to read again, before any not-found answer.
  if (isError) {
    return (
      <div role="alert">
        <EmptyState
          size="sm"
          title={t("common.loadFailedTitle")}
          description={t("common.loadFailedDescription")}
          action={
            onRetry ? (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                {t("common.retry")}
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  if (onNotFound) {
    return (
      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={t("common.notFoundTitle")}
        description={notFoundMessage ?? t("common.notFoundDescription")}
        hideCancel
        onConfirm={handleNotFoundConfirm}
      />
    );
  }

  return <EmptyState size="sm" title={notFoundMessage ?? t("common.notFound")} description={notFoundMessage ? undefined : t("common.notFoundDescription")} />;
}
