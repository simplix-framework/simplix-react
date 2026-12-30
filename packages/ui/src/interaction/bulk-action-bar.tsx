import type { ReactNode } from "react";
import { useTranslation } from "@simplix-react/i18n/react";

import { Button } from "../base/controls/button";
import { slotAttributes } from "../design/slot-style";
import { bulkActionBarActionsStyle, bulkActionBarCountStyle, bulkActionBarStyle } from "./bulk-action-bar.style";

export interface BulkActionBarProps {
  /** How many rows are selected; the bar shows while this is above 0. */
  count: number;
  /** Says how many are selected, the number in the sentence; the framework's own words when left out. */
  selectedLabel?: (count: number) => ReactNode;
  /**
   * @deprecated No longer drawn. It was the words beside the number, and a sentence of two pieces fits no
   * language's spacing (`1selected`). Leave it out, or word the sentence with {@link selectedLabel}.
   */
  countLabel?: ReactNode;
  /** The actions the selection can take, as buttons. */
  children: ReactNode;
  /** Clears the selection. */
  onClear: () => void;
  /** The clear button's label, e.g. 「선택 해제」. */
  clearLabel: string;
  className?: string;
}

/**
 * The actions for the rows a reader has selected, in a bar that rises over the list.
 *
 * <p>It stays mounted while nothing is selected so its arrival and departure animate; it is then
 * hidden from assistive technology and takes no pointer. Escape clears the selection from
 * anywhere in the bar.
 */
export function BulkActionBar({ count, selectedLabel, children, onClear, clearLabel, className }: BulkActionBarProps) {
  const { t } = useTranslation("simplix/ui");
  const open = count > 0;
  return (
    <div
      role="toolbar"
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // The press is spent: a record the bar stands in would close with it.
        e.preventDefault();
        onClear();
      }}
      className={`flex items-center ${className ?? ""}`.trim()}
      {...slotAttributes(bulkActionBarStyle, { open })}
    >
      <span {...slotAttributes(bulkActionBarCountStyle, {})}>{selectedLabel ? selectedLabel(count) : t("list.selected", { count })}</span>
      <span className="flex flex-1 flex-wrap items-center justify-end" {...slotAttributes(bulkActionBarActionsStyle, {})}>
        {children}
      </span>
      <Button variant="ghost" size="sm" onClick={onClear}>
        {clearLabel}
      </Button>
    </div>
  );
}
