# ledger: design brief

The worked example of USAGE.md §0 for a bookkeeping screen. Copy this file next to `app.identity.css` and
rewrite it for your own app; the reasons below are the part worth keeping.

## Design brief
- Who uses this, and the one task they do most: an accountant at a small or mid-size company reviews and posts the month's journals for one account.
- Density: compact on a desk, touch on a phone, because a phone is where a journal gets reviewed and approved.
- Mood, in three words (not "clean", "modern" or "intuitive"): exact, quiet, paper-like.
- Axes: data-primary=indigo data-neutral=grey data-style=soft default theme=follows the OS.
- Type: IBM Plex Sans for display and body, JetBrains Mono for amounts, both with tabular figures so a column of amounts lines up.
- Shape and depth: radius 2px to 6px; borders carry depth, and only overlays (popover, drawer, modal) keep a visible shadow.
- Screens and their archetype (§7b): the account register with a journal detail, archetype 2, master-detail.
- One thing this app has that a default Freeday app does not: negative amounts in parentheses, right-aligned in mono, with a running balance on every posted row.

## Why

**Indigo, not emerald.** On an accounting screen green already means posted or positive, and the kit's
success colour is green. An emerald primary button next to a green "Diposting" badge reads as the same thing.
Indigo is used by no status colour, so the primary action and the statuses stay apart.

**Grey, not slate.** Slate has a blue cast; grey has none, which keeps a page of figures close to paper and
leaves indigo as the only colour on it.

**Compact on a desk, touch on a phone.** A register is read row by row, and compact fits a month of one account
on one screen. On a phone the same rows are tapped, and 32px targets turn a tap into a retry, so the screen
switches to touch (44px) at the width where the shell swaps the sidebar for a drawer (`breakpoints.nav`).

**IBM Plex Sans for display too.** A second display face would be decoration on a screen whose headings are
an account name and a month. One family keeps the page quiet.

**Small radius, flat surfaces.** Paper has corners and no shadow. Depth comes from the border; `--shadow-1`
stays a hairline because the switch thumb and table edges read it, and an overlay keeps its shadow so it still
sits above the page.

**Parentheses for negatives.** Accountants read `(500.000)` as negative at a glance, and the sign is a shape,
so colour is never the only signal. The column headers carry "(Rp)", so the cells carry no symbol.
