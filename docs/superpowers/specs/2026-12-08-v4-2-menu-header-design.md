# Freeday 4.2.0: menu header, labelled groups, disabled triggers

Status: design agreed with the owner 2026-12-08. Source: consumer note `#149`, raised after both consuming apps moved
to `FdyMenu` in 4.1.0. Every change adds API, so the release is a minor.

## 1. Why

Two apps replaced their own menu composable with `FdyMenu` and three menus moved cleanly. Two gaps kept the rest
back:

- An account menu needs an identity block (name, email, a role badge) above its items, and a scope picker needs a
  small label over its radio list. `FdyMenu` renders only items and separators.
- A company picker disables its trigger while there is nothing to pick. No wrapper can disable its trigger.

## 2. Scope

| # | Change | Stacks |
|---|---|---|
| 1 | `.fdy-menu__header`: a free-content block at the top of a menu, outside the focus order | raw, Vue, React, Blazor |
| 2 | `.fdy-menu__label` over a `role="group"`, and a typed group row in `items` | raw, Vue, React, Blazor |
| 3 | `triggerDisabled` / `TriggerDisabled` on `FdyMenu` | Vue, React, Blazor |
| 4 | `triggerDisabled` / `TriggerDisabled` on `FdyPopover` (owner: keep the two wrappers alike) | Vue, React, Blazor |

Out of scope: a header in `FdyPopover` (it already takes free content), a panel wrapper around `<ul role="menu">`
(owner chose the header inside the menu), changes to `src/freeday-menu.js` or `src/freeday-popover.js` beyond what a
test proves necessary.

## 3. Raw markup and CSS

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="acct-t" type="button" aria-haspopup="menu" aria-expanded="false">Account</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="acct-t" aria-describedby="acct-h" hidden>
    <li role="none" class="fdy-menu__header" id="acct-h">…name, email, badge…</li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none">
      <span class="fdy-menu__label" id="scope-l">Customer scope</span>
      <ul role="group" aria-labelledby="scope-l">
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">All customers</button></li>
        …
      </ul>
    </li>
    <li role="none"><button class="fdy-menu__item" type="button" role="menuitem">Sign out</button></li>
  </ul>
</div>
```

- **Header.** `<li role="none" class="fdy-menu__header">`, the first child of the menu. It holds any content, is not
  an item, so the arrows skip it and a click on it neither selects nor closes. The menu's `aria-describedby` points at
  it, so a screen reader reads the identity once when the menu opens. Interactive content inside the header is not
  supported (a menu's only focus stops are its items); the docs say so.
- **Label.** `<span class="fdy-menu__label">` before a `<ul role="group">` inside the same `<li role="none">`, and the
  group names itself with `aria-labelledby`. The radios of that group form one set, which the enhancer already does.
- **CSS** (`src/components/menu.css`, tokens only):

```css
.fdy-menu__header{display:block;padding:var(--space-2) var(--space-3);font-size:var(--text-sm);color:var(--color-text);white-space:normal;}
.fdy-menu__label{display:block;padding:var(--space-2) var(--space-3) var(--space-1);font-size:var(--text-xs);font-weight:var(--weight-semibold);color:var(--color-text-muted);}
```

  The label's ink pair is `--color-text-muted` over `--color-surface-raised`; the plan confirms it is in
  `test/contrast.test.mjs` (the muted-text loop) and adds it if not.
- **Enhancer.** No change expected: neither element matches `ITEM`. Tests prove the arrows skip both, a click on
  either does nothing, and `menuItems` still counts only items.

## 4. `FdyMenu`

### 4.1 Header slot

| Vue | React | Blazor |
|---|---|---|
| slot `header` | `header?: ReactNode` | `HeaderContent` (`RenderFragment?`) |

- Rendered as `<li role="none" class="fdy-menu__header" :id>` first in the menu, with `aria-describedby` on the
  `<ul role="menu">` pointing at it, only when the slot has content. Vue reuses the "slot renders something" helper
  that `FdyAppShell.vue` already has (`vnodeShows` / `slotShows`), moved to a shared module so both components import
  it. React treats `null`, `undefined`, `false`, `''` and an empty array as no header, as `FdyAppShell` does.
- A separator after the header is the app's choice: it is the first row of `items`.

### 4.2 Group rows

```ts
export interface FdyMenuGroup { group: string; items: FdyMenuEntry[] }
export type FdyMenuItem = FdyMenuEntry | { separator: true } | FdyMenuGroup;
```

- Blazor: `FdyMenuItemKind.Group`, an `Items` property (`IReadOnlyList<FdyMenuItem>`), and a factory
  `FdyMenuItem.Group(string label, params FdyMenuItem[] items)`. `Label` holds the group's text.
- Rendered as `<li role="none"><span class="fdy-menu__label" :id>{group}</span><ul role="group" aria-labelledby>…</ul></li>`,
  each entry inside exactly as a top-level entry (role, `aria-checked`, danger, disabled, the item slot).
- Rules, checked when `items` is read, each failure an `Error` (Vue, React) or `ArgumentException` (Blazor) that names
  the group:
  - a group holds only entries: no separator, no nested group;
  - a group's `group` text is not empty;
  - keys are unique across the whole menu, groups included (the 4.1 duplicate-key rule extends into groups).
- The radios of a group form one set; ungrouped radios form another. `select` still reports only the key, and the app
  still owns `checked`.

### 4.3 `triggerDisabled`

| Vue / React | Blazor | Type | Default |
|---|---|---|---|
| `triggerDisabled` | `TriggerDisabled` | boolean | `false` |

- Becomes the trigger button's native `disabled`, so it cannot be clicked, focused by Tab or opened by keys.
- If it turns true while the menu is open, the wrapper closes the menu with `FreedayMenu.close` and reports `false`
  (`update:open` / `onOpenChange` / `OpenChanged`). A disabled button cannot take focus back, so without this an
  Escape would drop focus to the body.
- `COMPONENTS.md` adds one sentence: in Vue, attributes not declared as props fall through to the root
  `.fdy-menu-wrap`, so style the trigger with `triggerClass`, or `:deep()` from a scoped style.

## 5. `FdyPopover`

The same `triggerDisabled` / `TriggerDisabled`, with the same two rules (native `disabled`; turning true while open
closes through `FreedayPopover.close` and reports `false`), and the same `$attrs` sentence.

## 6. Accessibility

- The header is described, not focused: `aria-describedby` on the menu. The label names its group through
  `aria-labelledby`. Neither adds a focus stop or a fake item.
- A disabled trigger is a native disabled button: announced as unavailable, skipped by Tab.
- The label ink is AA text contrast in both themes and under every palette and neutral (contrast gate).
- No new design tokens. No new component tokens.

## 7. Tests

Real Chrome with CDP input, both themes where colour is read.

- **Raw** (`browser/menu-roles.mjs` or a new spec): a menu with a header and a labelled group. ArrowDown from the
  trigger lands on the first item, End on the last, the arrows never stop on the header or label; a click on the
  header or label keeps the menu open and dispatches nothing; the group's accessible name is the label text
  (`axName`); the menu's description is the header text; the radios of the group and the ungrouped radios are
  separate sets; computed label colour equals `--color-text-muted`.
- **Vue and React** (`browser/menu-wrappers.mjs`): header renders and describes the menu; an empty header slot renders
  nothing; a group row renders label plus group with the right roles; keys across groups must be unique (throws);
  a separator or nested group inside a group throws; `triggerDisabled` blocks click and keys; turning it on while
  open closes the menu and reports `false`. The same `triggerDisabled` cases for `FdyPopover`.
- **Blazor**: bUnit for the markup, the rules and the parameters; one `browser/blazor-server.mjs` case for
  `TriggerDisabled` closing an open menu.
- `test/docs.test.mjs` keeps prop parity across stacks and COMPONENTS.

## 8. Docs

- `COMPONENTS.md`: Menu section (header, label, group markup), `FdyMenu` props and items tables, `FdyPopover` props
  table, the `$attrs` sentence on both.
- `docs/index.html`: an account menu demo with a header, and a scope picker with a labelled group. Indonesian
  `doc-desc`, EN entries.
- `CHANGELOG.md` `[Unreleased]` in Indonesian with an "Untuk app" list: drop a hand-written account menu, put the
  scope label back as a group, drop a disabled-button fallback beside `FdyMenu`.
- `NEXT-UP.md`: remove "typed `FdyMenu` cannot make several radio sets" from the 4.1 leftovers row.
- `docs/agent-onboarding.md`: the recent-additions table.
