import { type ReactNode, useContext, useLayoutEffect } from "react";

import { ListDetailContext } from "./list-detail-context";
import { openFormOf } from "./use-record-on-phone";
import type { UseFadeTransitionResult } from "./use-fade-transition";
import type { UseListDetailStateResult } from "./use-list-detail-state";

/** Props for {@link ListDetailViewSwitch}. */
export interface ListDetailViewSwitchProps {
  state: UseListDetailStateResult;
  fade: UseFadeTransitionResult;
  renderDetail: (entityId: string) => ReactNode;
  renderNew?: () => ReactNode;
  renderEdit?: (entityId: string) => ReactNode;
}

/**
 * Declarative view-switch for list-detail layouts.
 * Replaces the repeated conditional rendering block (~20 lines) in every
 * list-detail page template.
 *
 * <p>An edit view with no `renderEdit` draws the record, so a pane that names a record is never
 * empty. A page without a new or an edit form states it to `useCrudNavigation` (`forms`), which
 * then never opens that view and corrects an address that names it.
 *
 * <p>While it draws a form it tells the {@link ListDetail} around it, which then keeps the form in
 * the place it was opened in when the window crosses a phone's width. Beside the list and in its place the pane moves the
 * keyboard with the record (`state.pane`).
 *
 * @example
 * ```tsx
 * <ListDetail.Detail>
 *   <ListDetail.ViewSwitch
 *     state={state}
 *     fade={fade}
 *     renderDetail={(id) => <PetDetail petId={id} ... />}
 *     renderNew={() => <PetForm ... />}
 *     renderEdit={(id) => <PetForm petId={id} ... />}
 *   />
 * </ListDetail.Detail>
 * ```
 */
export function ListDetailViewSwitch({
  state,
  fade,
  renderDetail,
  renderNew,
  renderEdit,
}: ListDetailViewSwitchProps) {
  const { setOpenForm, variant } = useContext(ListDetailContext);
  // An overlay moves the keyboard by itself, and closes on Escape.
  const pane = variant === "panel" ? state.pane : undefined;
  const drawsForm = state.view === "new" ? renderNew !== undefined : state.view === "edit" && Boolean(state.selectedId) && renderEdit !== undefined;
  const openForm = drawsForm ? openFormOf(state.view, state.selectedId) : undefined;
  useLayoutEffect(() => {
    setOpenForm?.(openForm);
    return () => setOpenForm?.(undefined);
  }, [setOpenForm, openForm]);

  if (state.view === "detail" && fade.displayedId) {
    return <div key={`detail-${fade.displayedId}`} data-record-pane="" {...pane} style={fade.style} className="flex flex-col flex-1 min-h-0">{renderDetail(fade.displayedId)}</div>;
  }

  if (state.view === "new" && renderNew) {
    return <div key="new" data-record-pane="" {...pane} className="flex flex-col flex-1 min-h-0">{renderNew()}</div>;
  }

  if (state.view === "edit" && state.selectedId && renderEdit) {
    return <div key={`edit-${state.selectedId}`} data-record-pane="" {...pane} className="flex flex-col flex-1 min-h-0">{renderEdit(state.selectedId)}</div>;
  }

  // No form edits this record here: the record itself is what the pane can show.
  if (state.view === "edit" && state.selectedId) {
    return <div key={`detail-${state.selectedId}`} data-record-pane="" {...pane} className="flex flex-col flex-1 min-h-0">{renderDetail(state.selectedId)}</div>;
  }

  return null;
}
