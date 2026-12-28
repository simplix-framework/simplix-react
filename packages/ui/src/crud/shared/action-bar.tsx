import { useTranslation } from "@simplix-react/i18n/react";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { useFlatUIComponents } from "../../provider/ui-provider";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import {
  actionBarButtonStyle,
  actionBarGroupStyle,
  actionBarLabelStyle,
  actionBarLeadStyle,
  actionBarMenuItemNameStyle,
  actionBarMenuItemReasonStyle,
  actionBarMenuItemStyle,
  actionBarRuleStyle,
  actionBarStyle,
} from "./action-bar.style";
import { EllipsisIcon } from "./icons";

/**
 * How a leading action is drawn: `emphasis` is the one to press first (filled with the commit
 * hue, put first by the caller), `caution` is hard to take back (its label in the delete ink),
 * `plain` is anything else.
 */
export type ActionBarTone = "emphasis" | "caution" | "plain";

/** An action of the leading group: the record's own work, which no other record shares. */
export interface ActionBarAction {
  /** Unique within the bar. */
  readonly key: string;
  readonly label: string;
  readonly icon?: ReactNode;
  /** Draws the icon alone, the label as its accessible name and title. Ignored without an icon. */
  readonly iconOnly?: boolean;
  readonly onClick?: () => void;
  readonly tone?: ActionBarTone;
  readonly disabled?: boolean;
  /** Why it cannot be pressed now; shown by the button on a hover, on the focus and on a press, and under its name in the menu. */
  readonly disabledReason?: string;
  readonly loading?: boolean;
  readonly loadingText?: ReactNode;
  /** `submit` for a form's step forward; a submit action is never folded, since the menu sits outside the form. */
  readonly type?: "button" | "submit";
  /**
   * The first to go into the 「⋯」 menu when the bar is short of room. Actions not marked go in
   * after the marked ones, from the end of the group; the first of those stays, its label cut, while
   * a readable piece of it fits.
   */
  readonly low?: boolean;
}

/** One button of the standard group. */
export interface ActionBarStandard {
  readonly label: string;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  readonly loading?: boolean;
  readonly loadingText?: ReactNode;
  /** `submit` for a form's commit; the bar then sends no click of its own. */
  readonly type?: "button" | "submit";
  /** The form a submit button belongs to, when it stands outside it. */
  readonly form?: string;
  /** Extra attributes tests and stylesheets read, such as `data-action`. */
  readonly attributes?: Record<string, string>;
}

/** Props of {@link ActionBar}. */
export interface ActionBarProps {
  /** The leading group's actions, in order: an action to press first stands first. */
  readonly actions?: readonly ActionBarAction[];
  /**
   * Nodes drawn ahead of `actions` in the leading group as they are. They are never folded into
   * the menu and keep their own widths: a caller's own control (a status line) that the bar
   * cannot redraw. Where they are so wide that the first action would have to leave the line, they
   * take a line of their own over the actions and wrap there.
   */
  readonly leading?: ReactNode;
  /** Delete: the first of the standard group. */
  readonly remove?: ActionBarStandard;
  /**
   * A second way to commit (「저장만」 beside 「초청하고 상신」), drawn plain directly before `confirm`.
   * Where the standard group alone is wider than the bar it goes into the 「⋯」 menu, so that the
   * commit and the way out stay in sight; the way out follows it only where the two are still too wide.
   */
  readonly confirmAlso?: ActionBarStandard;
  /** Edit, save or register: the second of the standard group. */
  readonly confirm?: ActionBarStandard;
  /** Close or cancel: the last of the standard group. */
  readonly exit?: ActionBarStandard;
  readonly className?: string;
}

/** What the 「⋯」 menu lists: a leading action, or what the standard group folds. */
type ActionBarMenuEntry = Pick<ActionBarAction, "key" | "label" | "icon" | "onClick" | "tone" | "disabled" | "disabledReason" | "loading">;

const GAP = 8;
/** The 「⋯」 button's width: drawn only once something folds, so it is not measured. */
const MORE_WIDTH = 49;
/** The least width at which the first action keeps its place with a cut label: its verb and the start of a name are read there. */
const LEAST_CUT = 112;

const OPEN_LAYOUT: DrawnLayout = { stack: false, folded: [], alsoFolded: false, exitFolded: false };

/**
 * Whether every bar under it takes two lines whenever it has a leading group, whatever the room: a
 * phone's screen, where a footer reads the same on every record (user decision of 2026-12-17).
 */
const ActionBarStackContext = createContext(false);

/** Makes every {@link ActionBar} under it take two lines when it has a leading group. */
export function ActionBarStackProvider({ stack, children }: { readonly stack: boolean; readonly children: ReactNode }) {
  return <ActionBarStackContext.Provider value={stack}>{children}</ActionBarStackContext.Provider>;
}

interface Layout {
  readonly stack: boolean;
  /** Keys of the actions in the 「⋯」 menu. */
  readonly folded: readonly string[];
  /** The first action where its label is wider than its line: it keeps its place and its label is cut. */
  readonly cut?: string;
  /** The caller's nodes stand on a line of their own over the actions: beside them no action had room. */
  readonly leadAlone?: boolean;
}

interface DrawnLayout extends Layout {
  /** Whether the second commit is in the 「⋯」 menu. */
  readonly alsoFolded: boolean;
  /** Whether the way out followed it there: the menu and the two left were still wider than the bar. */
  readonly exitFolded: boolean;
}

/**
 * Which actions to fold so the leading group fits `room`: the `low` ones from the end first, then
 * the rest from the end. `widths` are the natural widths in the order of `actions`.
 */
export function foldToFit(
  actions: readonly Pick<ActionBarAction, "key" | "low">[],
  widths: readonly number[],
  fixed: number,
  more: number,
  room: number,
): string[] {
  const order = [
    ...actions.map((a, i) => ({ a, i })).filter(({ a }) => a.low).reverse(),
    ...actions.map((a, i) => ({ a, i })).filter(({ a }) => !a.low).reverse(),
  ];
  const folded: string[] = [];
  const width = () =>
    fixed + actions.reduce((sum, a, i) => (folded.includes(a.key) ? sum : sum + (widths[i] ?? 0)), 0) + (folded.length > 0 ? more : 0);
  for (const { a } of order) {
    if (width() <= room) break;
    folded.push(a.key);
  }
  return folded;
}

/**
 * Decides the bar's layout from measured widths. Off a phone the bar keeps one line: when the two
 * groups would meet, leading actions fold into the menu from the end (the `low` ones first), and it
 * takes two lines (leading first) only when even the menu alone cannot stand beside the standard
 * group. On a phone (`stacked`) it takes two lines whenever something leads (user decision of
 * 2026-12-18).
 *
 * <p>The first action is what the record waits for, so a label too wide for its line (a check-in that
 * names a visitor of forty letters) does not send it into the menu: it stays with its label cut.
 *
 * <p>The caller's nodes (`leading`) are often a sentence that says why the form is held. On two lines, one that would
 * send the first action into the menu, or is wider than the bar by itself, takes a line of its own over the actions:
 * cut at the edge of a phone it said half of the reason and pushed the only action out of the screen.
 */
export function layoutActionBar(input: {
  /** Two lines whenever something leads, whatever the room (a phone). */
  readonly stacked?: boolean;
  readonly room: number;
  readonly actions: readonly Pick<ActionBarAction, "key" | "low">[];
  readonly widths: readonly number[];
  readonly leading: number;
  readonly standard: number;
  readonly more: number;
}): Layout {
  const { stacked = false, room, actions, widths, leading, standard, more } = input;
  const first = actions.find((a) => !a.low)?.key;
  const foldInto = (line: number, lead: number): Pick<Layout, "folded" | "cut"> => {
    const folded = foldToFit(actions, widths, lead, more, line);
    if (first === undefined || !folded.includes(first)) return { folded };
    const others = folded.filter((key) => key !== first);
    return line - lead - (others.length > 0 ? more : 0) >= LEAST_CUT ? { folded: others, cut: first } : { folded };
  };
  const all = leading + widths.reduce((sum, w) => sum + w, 0);
  const hasLeading = leading > 0 || actions.length > 0;
  const onTwoLines = (): Layout => {
    if (room <= 0) return { stack: true, folded: [] };
    const shared = foldInto(room, leading);
    const crowded = leading > room || (leading > 0 && first !== undefined && shared.folded.includes(first));
    return crowded ? { stack: true, ...foldInto(room, 0), leadAlone: true } : { stack: true, ...shared };
  };
  if (!hasLeading || standard === 0) return { stack: false, ...(room > 0 ? foldInto(room, leading) : { folded: [] }) };
  if (stacked) return onTwoLines();
  if (room <= 0 || all + GAP + standard <= room) return { stack: false, folded: [] };
  const beside = foldInto(room - GAP - standard, leading);
  const besideWidth =
    leading + actions.reduce((sum, a, i) => (beside.folded.includes(a.key) ? sum : sum + (widths[i] ?? 0)), 0) + (beside.folded.length > 0 ? more : 0);
  if (beside.cut !== undefined || besideWidth + GAP + standard <= room) return { stack: false, ...beside };
  return onTwoLines();
}

/** The width the caller's nodes ask for on one line; on a line of their own they fill it, so they are read unfilled. */
function leadWidth(lead: HTMLElement | null): number {
  if (!lead) return 0;
  const alone = lead.dataset.alone;
  if (alone !== "true") return lead.offsetWidth;
  lead.dataset.alone = "false";
  const width = lead.offsetWidth;
  lead.dataset.alone = alone;
  return width;
}

/**
 * The footer row of a record, a form or a window: the record's own actions in a leading group,
 * the standard group of delete, commit and close at the end, every group a row of joined buttons.
 *
 * <p>Short of room, the leading group folds its actions into a 「⋯」 menu from the end, the `low`
 * ones first, and the bar keeps one line; the first action stays, with its label cut where it is too wide. Only when the menu alone cannot stand beside the standard
 * group does it take two lines: the leading group on the first, the standard group on the second,
 * each sharing its line evenly. On a phone it takes two lines whenever something leads. A caller's sentence too long to
 * share the leading line with the first action wraps on a line of its own over it. In a
 * standard group wider than the bar `confirmAlso` folds first and `exit` after it, never the commit.
 */
export function ActionBar({ actions = [], leading, remove, confirmAlso, confirm, exit, className }: ActionBarProps) {
  const { t } = useTranslation("simplix/ui");
  const { Button, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } = useFlatUIComponents();
  const barRef = useRef<HTMLDivElement>(null);
  const leadingRef = useRef<HTMLSpanElement>(null);
  const standardRef = useRef<HTMLDivElement>(null);
  // Natural widths, read while the bar draws every action on one line (the layout it starts in):
  // a stacked bar stretches its buttons and a folded action is not drawn, so neither can be read then.
  const natural = useRef<{ actions: Map<string, number>; standard: number; also: number; exit: number; more: number }>({
    actions: new Map(),
    standard: 0,
    also: 0,
    exit: 0,
    more: MORE_WIDTH,
  });
  const stacked = useContext(ActionBarStackContext);
  const [layout, setLayout] = useState<DrawnLayout>(OPEN_LAYOUT);
  // What the layout depends on besides the room: the actions, the standard buttons' labels and
  // whether caller nodes lead. A new array of the same actions does not lay out again.
  const signature = [
    actions.map((a) => `${a.key}:${a.label}:${a.low ? 1 : 0}`).join("|"),
    [remove?.label, confirmAlso?.label, confirm?.label, exit?.label].join("|"),
    leading ? "leading" : "",
    stacked ? "stacked" : "",
  ].join("#");
  const measuredSignature = useRef<string | null>(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === "undefined") return;
    const open = !layout.stack && !layout.leadAlone && layout.folded.length === 0 && layout.cut === undefined && !layout.alsoFolded && !layout.exitFolded;
    if (measuredSignature.current !== signature) {
      // Something new to lay out: draw it on one line first, then read it.
      if (!open) {
        setLayout(OPEN_LAYOUT);
        return;
      }
      const widths = new Map<string, number>();
      bar.querySelectorAll<HTMLElement>("[data-action-bar-key]").forEach((el) => {
        widths.set(el.dataset.actionBarKey ?? "", el.offsetWidth);
      });
      const group = standardRef.current;
      // A lone group on a phone fills its line, which says nothing of what its buttons need: it is read
      // unfilled and put back before anything is painted.
      const fill = group?.dataset.fill;
      if (group && fill === "true") group.dataset.fill = "false";
      natural.current = {
        ...natural.current,
        actions: widths,
        standard: group?.offsetWidth ?? 0,
        also: group?.querySelector<HTMLElement>("[data-action-bar-also]")?.offsetWidth ?? 0,
        exit: group?.querySelector<HTMLElement>("[data-action-bar-exit]")?.offsetWidth ?? 0,
      };
      if (group && fill !== undefined) group.dataset.fill = fill;
      measuredSignature.current = signature;
    }
    const decide = () => {
      const n = natural.current;
      const alsoFolded = n.also > 0 && bar.clientWidth > 0 && n.standard > bar.clientWidth;
      const beside = alsoFolded ? n.standard - n.also + n.more : n.standard;
      // A cut-off way out is no way out: long words on a narrow phone send it after the second commit.
      const exitFolded = alsoFolded && beside > bar.clientWidth;
      const foldable = actions.filter((a) => a.type !== "submit");
      const fixed = actions.filter((a) => a.type === "submit").reduce((sum, a) => sum + (n.actions.get(a.key) ?? 0), 0);
      const next = layoutActionBar({
        stacked,
        room: bar.clientWidth,
        actions: foldable,
        widths: foldable.map((a) => n.actions.get(a.key) ?? 0),
        // The caller's nodes keep their own width on either layout, so they are read as they stand:
        // they can grow after the bar is laid out (a record's verbs arrive with the record).
        leading: leadWidth(leadingRef.current) + fixed,
        standard: exitFolded ? beside - n.exit : beside,
        more: n.more,
      });
      setLayout((prev) =>
        prev.stack === next.stack && prev.cut === next.cut && (prev.leadAlone ?? false) === (next.leadAlone ?? false) && prev.folded.join() === next.folded.join() && prev.alsoFolded === alsoFolded && prev.exitFolded === exitFolded ? prev : { ...next, alsoFolded, exitFolded },
      );
    };
    decide();
    const observer = new ResizeObserver(decide);
    observer.observe(bar);
    if (leadingRef.current) observer.observe(leadingRef.current);
    return () => observer.disconnect();
    // `signature` stands for the actions and the labels.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, layout]);

  const standing = actions.filter((a) => !layout.folded.includes(a.key));
  const folded = actions.filter((a) => layout.folded.includes(a.key));
  const hasLeading = Boolean(leading) || actions.length > 0;
  // One menu a bar: what the standard group folds joins the leading group's, and has one in its own place without it.
  const foldedStandards = [
    ...(layout.alsoFolded && confirmAlso ? [{ key: "confirm-also", ...confirmAlso }] : []),
    ...(layout.exitFolded && exit ? [{ key: "exit", ...exit }] : []),
  ];
  const standards = [
    remove ? { key: "remove", tone: "remove" as const, action: remove } : null,
    confirmAlso ? { key: "also", tone: "plain" as const, action: confirmAlso } : null,
    confirm ? { key: "confirm", tone: "confirm" as const, action: confirm } : null,
    exit ? { key: "exit", tone: "plain" as const, action: exit } : null,
  ].filter((one) => one !== null);

  const actionButton = (action: ActionBarAction) => {
    const iconOnly = Boolean(action.iconOnly && action.icon);
    const cut = !iconOnly && layout.cut === action.key;
    return (
      <Button
        key={action.key}
        type={action.type ?? "button"}
        size={iconOnly ? "icon-sm" : "sm"}
        variant="outline"
        onClick={action.onClick}
        disabled={action.disabled}
        loading={action.loading}
        loadingText={action.loadingText}
        aria-label={iconOnly ? action.label : undefined}
        title={iconOnly || cut ? action.label : undefined}
        // Its title is dropped with its press, so a button of a glyph alone names itself before its reason.
        disabledReason={iconOnly && action.disabledReason ? `${action.label}: ${action.disabledReason}` : action.disabledReason}
        data-action-bar-key={action.key}
        {...partAttributes(actionBarButtonStyle, { tone: action.tone ?? "plain", cut })}
      >
        {action.icon}
        {iconOnly ? null : cut ? <span {...slotAttributes(actionBarLabelStyle, {})}>{action.label}</span> : action.label}
      </Button>
    );
  };

  const standardButton = (one: (typeof standards)[number]) => (
    <Button
      key={one.key}
      type={one.action.type ?? "button"}
      form={one.action.form}
      size="sm"
      variant="outline"
      onClick={one.action.onClick}
      disabled={one.action.disabled}
      loading={one.action.loading}
      loadingText={one.action.loadingText}
      disabledReason={one.action.disabledReason}
      data-action-bar-also={one.key === "also" ? "" : undefined}
      data-action-bar-exit={one.key === "exit" ? "" : undefined}
      {...(one.action.attributes ?? {})}
      {...partAttributes(actionBarButtonStyle, { tone: one.tone })}
    >
      {one.action.label}
    </Button>
  );

  const moreButton = (running: boolean) => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      loading={running}
      loadingText=""
      aria-label={t("common.moreActions")}
      title={t("common.moreActions")}
      {...partAttributes(actionBarButtonStyle, { tone: "plain" })}
    >
      <EllipsisIcon className="size-4" />
    </Button>
  );

  const menuOf = (entries: readonly ActionBarMenuEntry[], align: "start" | "end") => (
    <DropdownMenu key="more">
      {/* The menu is shut while its verb runs, so its button says so in the verb's place. */}
      <DropdownMenuTrigger asChild>{moreButton(entries.some((entry) => entry.key === "confirm-also" && entry.loading))}</DropdownMenuTrigger>
      {/* The bar stands at the foot of its panel, so the menu opens upward over it. */}
      <DropdownMenuContent
        side="top"
        align={align}
        onCloseAutoFocus={(event) => {
          // A verb that took the reader somewhere (the field it could not go on without) keeps them
          // there: the menu puts the focus back on its button only where nothing else holds it.
          const held = document.activeElement;
          if (held && held !== document.body && !(event.currentTarget as HTMLElement | null)?.contains(held)) event.preventDefault();
        }}
      >
        {entries.map((action) => (
          <DropdownMenuItem
            key={action.key}
            disabled={action.disabled}
            onSelect={() => action.onClick?.()}
            {...partAttributes(actionBarMenuItemStyle, { caution: action.tone === "caution", explained: Boolean(action.disabled && action.disabledReason) })}
          >
            {action.icon}
            <span className="flex min-w-0 flex-col">
              <span {...slotAttributes(actionBarMenuItemNameStyle, { faded: Boolean(action.disabled && action.disabledReason) })}>{action.label}</span>
              {action.disabled && action.disabledReason ? (
                <span {...slotAttributes(actionBarMenuItemReasonStyle, {})}>{action.disabledReason}</span>
              ) : null}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div ref={barRef} className={className} {...slotAttributes(actionBarStyle, { stack: layout.stack, lone: !hasLeading })}>
      {hasLeading ? (
        <div {...slotAttributes(actionBarGroupStyle, { fill: layout.stack, cut: layout.cut !== undefined, wrap: layout.leadAlone === true })}>
          {leading ? (
            // Measured where it stands: a caller's nodes are not drawn twice. They are no button of the group, so
            // the first button keeps a distance from them (a padding, which the measure counts) and its own corners.
            <span ref={leadingRef} {...slotAttributes(actionBarLeadStyle, { apart: actions.length > 0 && !layout.leadAlone, alone: layout.leadAlone === true, over: layout.leadAlone === true && actions.length > 0 })}>
              {leading}
            </span>
          ) : null}
          {standing.map((action) => actionButton(action))}
          {folded.length > 0 ? menuOf([...folded, ...foldedStandards], layout.stack ? "end" : "start") : null}
        </div>
      ) : null}
      {hasLeading && standards.length > 0 && layout.stack ? <div aria-hidden {...slotAttributes(actionBarRuleStyle, {})} /> : null}
      {standards.length > 0 ? (
        // On a phone a lone standard group fills its line as a stacked one does, so a footer reads the
        // same on every record.
        <div ref={standardRef} {...slotAttributes(actionBarGroupStyle, { fill: layout.stack || (stacked && !hasLeading) })}>
          {standards.map((one) => {
            if (one.key === "also" && layout.alsoFolded) return folded.length > 0 ? null : menuOf(foldedStandards, "end");
            return one.key === "exit" && layout.exitFolded ? null : standardButton(one);
          })}
        </div>
      ) : null}
    </div>
  );
}
