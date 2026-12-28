import { useTranslation } from "@simplix-react/i18n/react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";

import { useHoldRecordPlace } from "../patterns/use-record-on-phone";
import { ALERT_BAR_BUTTON_STRUCTURE, alertBarAttributes, AlertBarActions, AlertPanel } from "./alert-panel";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** What the last press answered, drawn ahead of the description as a paragraph of its own. */
  notice?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** When true, hides the cancel button. Useful for info-only dialogs. */
  hideCancel?: boolean;
  /** Draws the confirm button as destructive, for a confirmation that deletes or discards. */
  destructive?: boolean;

  onConfirm: () => void;
  isPending?: boolean;
  pendingLabel?: string;
}

/**
 * Confirmation dialog: a title, an optional description, and a footer that commits or cancels.
 *
 * @remarks
 * Drawn in {@link AlertPanel}, so a long description scrolls inside the panel and the footer
 * stays reachable at any window height.
 *
 * @param props - {@link ConfirmDialogProps}
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  notice,
  confirmLabel,
  cancelLabel,

  hideCancel = false,
  destructive = false,
  onConfirm,
  isPending = false,
  pendingLabel,
}: ConfirmDialogProps) {
  const { t } = useTranslation("simplix/ui");
  // The record it asks about keeps its place meanwhile, and a form whose save it holds is known to wait on the reader.
  useHoldRecordPlace(open);
  const resolvedConfirmLabel = confirmLabel ?? t("common.confirm");
  const resolvedCancelLabel = cancelLabel ?? t("common.cancel");

  return (
    <AlertPanel
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      notice={notice}
      actions={(() => {
        const cancel = hideCancel ? null : (
          <AlertDialog.Cancel className={ALERT_BAR_BUTTON_STRUCTURE} {...alertBarAttributes("plain")} disabled={isPending}>
            {resolvedCancelLabel}
          </AlertDialog.Cancel>
        );
        // The two answers stand together at the end, as a form's save and its cancel do: a delete or a
        // discard as the standard group's delete, any other as its commit. An info-only panel's
        // single button is its way out, plain at the end.
        const tone = destructive ? "remove" : hideCancel ? "plain" : "confirm";
        const action = (
          <AlertDialog.Action
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            className={ALERT_BAR_BUTTON_STRUCTURE}
            {...alertBarAttributes(tone)}
            disabled={isPending}
          >
            {isPending ? (pendingLabel ?? resolvedConfirmLabel) : resolvedConfirmLabel}
          </AlertDialog.Action>
        );
        return (
          <AlertBarActions
            standard={
              <>
                {action}
                {cancel}
              </>
            }
          />
        );
      })()}
    />
  );
}
