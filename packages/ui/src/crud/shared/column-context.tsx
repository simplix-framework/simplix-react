import { type Dispatch, type SetStateAction, createContext, useContext } from "react";

export interface ColumnInfo {
  field: string;
  label: string;
  /** The column is declared but not drawn, because the list is narrower than the width it needs. */
  dropped?: boolean;
}

export type CrudListViewMode = "list" | "grid";

/** What the select-all of a card list reads and does. */
export interface CardSelectAll {
  /** Whether every row of the page is selected. */
  readonly checked: boolean;
  /** Selects every row of the page, or none where all are selected. */
  readonly toggle: () => void;
}

export interface CrudListColumnContextValue {
  columns: ColumnInfo[];
  setColumns: Dispatch<SetStateAction<ColumnInfo[]>>;
  hiddenColumns: Set<string>;
  setHiddenColumns: Dispatch<SetStateAction<Set<string>>>;
  /** Columns the reader switched on that the list's width would have dropped; they are drawn anyway. */
  shownColumns: Set<string>;
  setShownColumns: Dispatch<SetStateAction<Set<string>>>;
  /** Effective card-mode mirror (responsive OR manual grid) — used to hide the column toggle. */
  isCardMode: boolean;
  setIsCardMode: Dispatch<SetStateAction<boolean>>;
  /** User-selected view. Drives manual grid rendering when the table opts into `gridView`. */
  viewMode: CrudListViewMode;
  setViewMode: Dispatch<SetStateAction<CrudListViewMode>>;
  /** True when the table declares grid as a selectable view (Table `gridView` + card slots). */
  canGridView: boolean;
  setCanGridView: Dispatch<SetStateAction<boolean>>;
  /** True when width < cardBreakpoint forces cards — used to hide the view toggle. */
  responsiveCardMode: boolean;
  setResponsiveCardMode: Dispatch<SetStateAction<boolean>>;
  /**
   * The select-all of the rows while they are drawn as selectable cards; null where the list draws
   * a table, whose header row holds the checkbox, or selects nothing.
   */
  cardSelectAll: CardSelectAll | null;
  setCardSelectAll: Dispatch<SetStateAction<CardSelectAll | null>>;
  /**
   * How many parts of the list's header draw the card select-all (the total badge does). While
   * there is none the card list draws it itself, above its first card.
   */
  selectAllHosts: number;
  setSelectAllHosts: Dispatch<SetStateAction<number>>;
}

export const CrudListColumnContext = createContext<CrudListColumnContextValue | null>(null);

export function useCrudListColumns() {
  return useContext(CrudListColumnContext);
}
