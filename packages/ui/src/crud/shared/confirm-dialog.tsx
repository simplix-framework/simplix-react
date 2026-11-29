import { useTranslation } from "@simplix-react/i18n/react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";

import { ALERT_BUTTON_STRUCTURE, alertActionAttributes, alertCancelAttributes, alertDangerActionAttributes, AlertPanel } from "./alert-panel";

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
  const resolvedConfirmLabel = confirmLabel ?? t("common.confirm");
  const resolvedCancelLabel = cancelLabel ?? t("common.cancel");

  return (
    <AlertPanel
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      notice={notice}
      actions={
        <>
          {!hideCancel && (
            <AlertDialog.Cancel className={ALERT_BUTTON_STRUCTURE} {...alertCancelAttributes} disabled={isPending}>
              {resolvedCancelLabel}
            </AlertDialog.Cancel>
          )}
          <AlertDialog.Action
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            className={ALERT_BUTTON_STRUCTURE}
            {...(destructive ? alertDangerActionAttributes : alertActionAttributes)}
            disabled={isPending}
          >
            {isPending ? (pendingLabel ?? resolvedConfirmLabel) : resolvedConfirmLabel}
          </AlertDialog.Action>
        </>
      }
    />
  );
}
