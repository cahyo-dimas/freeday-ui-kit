# ledger: design brief

The worked example of USAGE.md §0 for a bookkeeping screen. Copy this file next to `app.identity.css` and
rewrite it for your own app; the reasons below are the part worth keeping.

## Design brief
- Who uses this, and the one task they do most: an accountant at a small or mid-size company reviews and posts the month's journals for one account.
- Density: compact on a desk, touch on a phone, because a phone is where a journal gets reviewed and approved.
- Mood, in three words (not "clean", "modern" or "intuitive"): vivid, exact, assured.
- Axes: data-primary=violet data-neutral=slate data-style=soft default theme=follows the OS.
- Type: Plus Jakarta Sans for display, body and figures, self-hosted from one variable file; amounts keep tabular figures so a column of amounts lines up.
- Shape and depth: radius 6px to 16px; soft, short shadows (8px of blur at most where there is also a border), borders on tables and fields.
- Screens and their archetype (§7b): the account register with a journal detail, archetype 2, master-detail.
- One thing this app has that a default Freeday app does not: the summary reads as the ledger equation, Saldo awal + Total debit − Total kredit = Saldo akhir, with the result on a violet surface.

## Why

**Violet.** On an accounting screen green already means posted, amber means reversed and red means a
loss or a deletion. Violet belongs to no status, so the primary action, the current row and the closing
balance carry one colour that never reads as a status. It is also far from the kit's azure default, which is
what this preset sets out to show: the kit's components take an app's own colour.

**Slate.** The kit's default neutral. Its blue cast sits well beside violet, where a warm neutral would fight
it and a hueless grey would make the page look unfinished next to a saturated primary.

**One font, self-hosted.** Plus Jakarta Sans has the open, rounded shapes that make a screen feel current, and
it has tabular figures, so the same family sets headings, labels and amounts. One variable file (Latin, weights
200 to 800, about 27 kB) replaces three families. The app serves it from its own folder, with no font
service involved, and the system sans stands in while it loads. Amounts keep `.fdy-mono`, which in this identity
is the same family with tabular figures turned on.

**A softer radius.** 6px on the smallest parts up to 16px on overlays reads as friendly without turning cards
into pills. Chips and badges keep the kit's full radius.

**Short shadows.** Surfaces lift by a shadow of a pixel or two; only overlays (popover, drawer, modal) cast a
long one. A border and a wide blur on the same element look smudged, so no shadow here goes past 8px of blur on
anything that also has a border.

**The equation.** The four totals are one sentence an accountant checks in their head: opening plus debits
minus credits gives closing. Writing the operators between the figures lets the eye check it, and each item's
icon in its own categorical tone tells the four apart at a glance. The tones say what kind of figure it is,
never whether it is good or bad, and the operators are hidden from screen readers, which read each label and
its figure. This is the screen's one loud element; the register, the filters and the detail stay calm,
because they are read all day.

**Icons where words are scanned.** Navigation, the primary action, the summary and the empty, no-match and
error states carry a Lucide icon beside their text. Icons never stand alone: every one has its words next to
it and is hidden from assistive technology.

**Compact on a desk, touch on a phone.** A register is read row by row, and compact fits a month of one
account on one screen. On a phone the same rows are tapped, and 32px targets turn a tap into a retry, so the
screen switches to touch (44px) at the width where the shell swaps the sidebar for a drawer
(`breakpoints.nav`).

**Parentheses for negatives.** Accountants read `(500.000)` as negative at a glance, and the sign is a shape,
so colour is never the only signal. The column headers carry "(Rp)", so the cells carry no symbol.
