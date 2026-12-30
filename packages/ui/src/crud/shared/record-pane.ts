export const HEADINGS = "h1, h2, h3, h4, h5, h6, [role='heading']";

/** What a record or a form is drawn in, beside its list or in the list's place (`ListDetail.ViewSwitch`). */
export const RECORD_PANE = "[data-record-pane]";

/** The heading a pane is called by: the one in the head of its record or form, at whatever level it is drawn, else its first. */
export function paneHeading(pane: Element): HTMLElement | null {
  return pane.querySelector<HTMLElement>(`[data-crud-slot="header"] :is(${HEADINGS})`) ?? pane.querySelector<HTMLElement>(HEADINGS);
}

/** Whether a pane still reads its record: it is called by the title of its page until then, or by nothing. */
export const paneIsReading = (pane: Element): boolean =>
  pane.querySelector('[data-slot="crud-detail-loading"], [data-part="crud-detail-content"] > [data-slot="query-fallback-loading"]') !== null;
