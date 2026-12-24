import { useTranslation } from "@simplix-react/i18n/react";

import { slotAttributes } from "../../design/slot-style";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { comboboxStatusStyle } from "./combobox-field.style";

/**
 * The line of a picker's open list that says its options could not be read, with the press that
 * reads them again. It stands where the list would say that nothing was found.
 */
export function OptionsFailure({ onRetry }: { readonly onRetry?: () => void }) {
  const { Button } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center" {...slotAttributes(comboboxStatusStyle, { kind: "failed" })}>
      {t("field.optionsFailed")}
      {onRetry && (
        <Button type="button" variant="outline" size="xs" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}
