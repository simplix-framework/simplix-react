import type { KeyboardEvent } from "react";

/**
 * How a row of a tree picker answers the search: `match` is a node that can be picked and whose own
 * name holds the text, `yes` one that can be picked and stands there for another reason (it is over
 * or under a match), and a row that cannot be picked carries none.
 */
export type TreeRowPick = "match" | "yes" | undefined;

/** The attributes {@link treeKeyDown} reads a row by. */
export function treeRowAttributes(depth: number, branch: "open" | "closed" | undefined, pick: TreeRowPick): Record<string, unknown> {
  return { "data-tree-row": depth, "data-tree-branch": branch, "data-tree-pick": pick };
}

const controlOf = (row: Element) => row.querySelector<HTMLElement>('button:not([data-tree-toggle]), input, [role="checkbox"]');
const depthOf = (row: Element) => Number(row.getAttribute("data-tree-row"));

/**
 * The keys of an open tree picker, as an `onKeyDown` of the panel that holds its search box and rows.
 *
 * In the search box the down arrow goes to the rows, and Enter picks the node the search names when
 * it names one alone; over several it goes to the first of them, where a second Enter picks it, so
 * nothing is picked that the reader was not shown. Among the rows the up and down arrows, Home and
 * End move, the right and left arrows open and close a branch or go to its first child and its
 * parent, and the up arrow from the first row returns to the search box. A key pressed while an
 * input method composes is left to it.
 */
export function treeKeyDown(e: KeyboardEvent<HTMLElement>): void {
  if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  const panel = e.currentTarget;
  const target = e.target as HTMLElement;
  const rows = Array.from(panel.querySelectorAll("[data-tree-row]")).filter((row) => controlOf(row)?.matches(":not(:disabled)"));
  const go = (row: Element | undefined) => {
    if (row) controlOf(row)?.focus();
  };

  const searchBox = panel.querySelector<HTMLInputElement>('input[type="search"]');
  if (target === searchBox) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      go(rows[0]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (searchBox.value.trim() === "") return;
      const matches = rows.filter((row) => row.getAttribute("data-tree-pick") === "match");
      if (matches.length === 1) controlOf(matches[0]!)?.click();
      else go(matches[0] ?? rows.find((row) => row.hasAttribute("data-tree-pick")) ?? rows[0]);
    }
    return;
  }

  const at = rows.findIndex((row) => row.contains(target));
  const row = rows[at];
  if (!row) return;
  const branch = row.getAttribute("data-tree-branch");
  const press = () => row.querySelector<HTMLElement>("[data-tree-toggle]")?.click();
  const moves: Record<string, () => void> = {
    ArrowDown: () => go(rows[at + 1]),
    ArrowUp: () => (at === 0 ? searchBox?.focus() : go(rows[at - 1])),
    Home: () => go(rows[0]),
    End: () => go(rows[rows.length - 1]),
    ArrowRight: () => {
      const next = rows[at + 1];
      if (branch === "closed") press();
      else if (branch === "open" && next && depthOf(next) > depthOf(row)) go(next);
    },
    ArrowLeft: () => {
      if (branch === "open") press();
      else go(rows.slice(0, at).reverse().find((above) => depthOf(above) < depthOf(row)));
    },
  };
  const move = moves[e.key];
  if (!move) return;
  e.preventDefault();
  move();
}
