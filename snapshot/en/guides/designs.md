# Choose and add a design

**English** | [한국어](/ko/guides/designs.md)

A design decides how every component looks; behaviour, keyboard handling and motion are the same in every design. `@simplix-react/ui` ships the designs `classic` (the default) and `clarity`, and a colour theme (`data-color-theme`) and a card fill (`data-fill`) apply on top of either.

## Choose a design

Pass the design to the root `UIProvider`. It writes `data-design` on the document element, so dialogs, popovers and toasts rendered into `document.body` take it too.

```tsx
import { UIProvider } from "@simplix-react/ui";
import { CLARITY_DESIGN } from "@simplix-react/ui/design";

<UIProvider design={CLARITY_DESIGN}>{app}</UIProvider>;
```

The classic rules are part of `theme.css`. Any other design loads its compiled stylesheets on demand through `Design.load`; the provider adds them to the page and moves `data-design` only once they are in, so the page never shows a design without its rules. They are placed after the page's own stylesheets: after the last stylesheet link of the body when the page names its stylesheet there (a page that paints a start state before its styles arrive does), and at the end of the head otherwise. A design stylesheet that came before the application's rules would declare its cascade layers first and lose to rules it is meant to follow.

![The provider loads the design stylesheets, then writes data-design on the document element, under which the design, the card fill and the colour theme apply](../../assets/figures/guides-designs-layers.en.svg)

A design brings its own `UIDefaults` (clarity sets `density: "comfortable"`); the provider's `defaults` still win over them. Without a `design`, the classic design applies.

## Mark what a component draws

Every element that carries a look is marked, and the look itself lives in a `.style.ts` declaration beside the component.

```ts
// toolbar.style.ts
import { defineSlotStyle } from "@simplix-react/ui/design";

export const toolbarStyle = defineSlotStyle({
  slot: "toolbar",
  base: "gap-2 rounded-md border bg-card p-2",
  variants: { tone: { plain: "", warn: "border-warning" } },
  defaultVariants: { tone: "plain" },
});
```

```tsx
// toolbar.tsx
<div className="flex items-center" {...slotAttributes(toolbarStyle, { tone })} />
```

- Structure classes (display, flex and grid flow, position, overflow, size) stay on the element; look classes (colour, border, radius, shadow, spacing, type) go into the declaration.
- An element that another component renders (a `Badge`, `Stack`, `PopoverContent`) is marked with `partAttributes` and a declaration with `as: "part"`; the component's own `data-slot` stays, and the part rule draws over it. A selector that reaches such an element names it as `[data-part=<name>]`, never `[data-slot=<name>]`. `design:check` runs `scripts/check-slot-spread.mjs`, which refuses both mistakes: a slot spread onto a component that writes its own `data-slot`, and a selector keyed on the wrong attribute.
- Keyboard focus is one visual in every design: `focus-visible:shadow-[var(--focus-halo)]`, an invalid control included; `--invalid-halo` is its look while the focus is elsewhere. A rule that resets a control's shadow (`shadow-none`, to drop a variant's resting shadow) also erases the halo, so the same rule writes the halo back on `:focus-visible`. Excluding focus with `:not(:focus-visible)` does not work in Storybook, whose pseudo-states addon rewrites it into a selector list that still matches the focused element.
- Entry and exit motion (`animate-in`, `fade-*`, `zoom-*`, `slide-*`) stays on the element: it is the same in every design, and the generator refuses it in a declaration.

Regenerate the stylesheets after changing a declaration:

```bash
pnpm --filter @simplix-react/ui design:css
pnpm --filter @simplix-react/ui design:check
```

`design:check` fails when a generated stylesheet is stale or when a design leaves a classic rule undrawn.

## Add a design

A design other than classic is a spec: class replacements applied to every declaration, then per-slot overrides merged over the result with tailwind-merge.

```ts
// src/design/<id>.spec.ts
import type { DesignSpec } from "./design-spec";

const spec: DesignSpec = {
  id: "<id>",
  replace: { "rounded-md": "rounded-[var(--radius-control)]", "shadow-sm": "shadow-none" },
  slots: {
    "table-header": "bg-[var(--table-head)]",
    "button variant=outline": "bg-card",
  },
};

export default spec;
```

1. Write the spec and a `theme/designs/<id>-tokens.css` scoped to `[data-design='<id>']`.
2. Generate it: `node scripts/build-design-css.mjs --design-spec src/design/<id>.spec.ts --out src/theme/designs/<id>.css --compiled src/design/<id>-stylesheet.ts --tokens src/theme/designs/<id>-tokens.css --tailwind-from <an app that depends on Tailwind>`, and add the command to `design:css` and, with `--check`, to `design:check`. `--compiled` writes the rules and the tokens as plain CSS in a TypeScript module; `theme.css` does not import them.
3. Add a `Design` to `src/design/design.ts` whose `load` imports that module (`load: () => import("./<id>-stylesheet").then((m) => [m.default])`), and add it to `DESIGNS`.
4. Run `node scripts/check-design-css.mjs --tailwind-from <an app that depends on Tailwind>`, which compiles every rule.

A UI kit adds its own slots the same way, with `--root <kit package>` and a spec that starts from the framework's `CLARITY_REPLACE`.

## Card fills

A colour theme names a fill (`ColorTheme.fill`): `plain`, `outline`, `raised`, `tint` or `lead`. The app writes it as `data-fill` on the document element, and `theme/fills.css` draws it under every design: `outline` and `raised` on `card` and `stat-card`, `tint` on `stat-card`. `plain` is the absence of the attribute. `theme/fills.css` has no rule for `lead`.

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/docs/en/guides/designs.md" target="_blank" rel="noopener noreferrer">Edit on GitHub</a></p>
