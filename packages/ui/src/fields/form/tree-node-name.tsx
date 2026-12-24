import type { ReactNode } from "react";

import { slotAttributes } from "../../design/slot-style";
import { treeSelectNameStyle, treeSelectReasonStyle } from "./tree-select-field.style";

/**
 * A node's name with why it cannot be picked beside it. The reason is the control's description, so
 * assistive technology hears it once and the name stays the name.
 */
export function TreeNodeName({ name, reason }: { readonly name: ReactNode; readonly reason?: string }) {
  const drawn = <span className="max-w-full truncate" {...slotAttributes(treeSelectNameStyle, {})}>{name}</span>;
  if (!reason) return drawn;
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
      {drawn}
      <span aria-hidden className="min-w-0 break-words" {...slotAttributes(treeSelectReasonStyle, {})}>{reason}</span>
    </span>
  );
}
