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
 *
 * With something typed the rows are what was found: the down arrow goes to the first node the search
 * names, and the up and down arrows, Home and End pass over a row that only opens, as the organization
 * a found person stands under. The left arrow still goes to it, and Enter on it goes to the first
 * node under it that can be picked, or stays where there is none: it would fold away what was found.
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
  const searching = searchBox !== null && searchBox.value.trim() !== "";
  const picks = rows.filter((row) => row.hasAttribute("data-tree-pick"));
  const matches = rows.filter((row) => row.getAttribute("data-tree-pick") === "match");
  const found = matches[0] ?? picks[0] ?? rows[0];
  if (target === searchBox) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      go(searching ? found : rows[0]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!searching) return;
      if (matches.length === 1) controlOf(matches[0]!)?.click();
      else go(found);
    }
    return;
  }

  const at = rows.findIndex((row) => row.contains(target));
  const row = rows[at];
  if (!row) return;
  const branch = row.getAttribute("data-tree-branch");
  const press = () => row.querySelector<HTMLElement>("[data-tree-toggle]")?.click();
  // The rows the arrows go over: what can be picked while something was found, else every row.
  const stops = searching && picks.length > 0 ? picks : rows;
  const below = stops.find((one) => rows.indexOf(one) > at);
  const above = stops.filter((one) => rows.indexOf(one) < at).at(-1);
  if (searching && e.key === "Enter" && branch === "open" && !row.hasAttribute("data-tree-pick") && controlOf(row) === target) {
    e.preventDefault();
    const after = rows.slice(at + 1);
    const end = after.findIndex((one) => depthOf(one) <= depthOf(row));
    go((end === -1 ? after : after.slice(0, end)).find((one) => one.hasAttribute("data-tree-pick")));
    return;
  }
  const moves: Record<string, () => void> = {
    ArrowDown: () => go(below),
    ArrowUp: () => (above ? go(above) : searchBox?.focus()),
    Home: () => go(stops[0]),
    End: () => go(stops.at(-1)),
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
