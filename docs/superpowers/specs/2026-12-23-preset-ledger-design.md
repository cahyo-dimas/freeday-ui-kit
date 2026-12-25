# Freeday: identity preset `ledger`, the B2 pilot (Design Spec)

- **Status:** built on the branch below, in all four stacks; not released. The release waits for the owner.
- **Date:** 2026-12-23
- **Kit version at writing:** 4.7.2. Target release: **4.8.0** (new shipped files, plus the kit changes of §2.3).
- **Branch:** `feat/preset-ledger`
- **Sub-project B2, pilot.** B2 is four identity presets (`ledger`, `inbox`, `thread`, `field`). The
  owner chose to build one first through release, then the other three in the same format.
  `ledger` is that one. Builds on 3.21.0 (identity contract, USAGE.md §0) and 3.22.0 (touch
  density, action bar, mobile doctrine, USAGE.md §8).
- **Trigger:** owner request, 2026-12-23. No consuming app asked for it; waiting for one takes too
  long.
- **The pilot sets the format.** `inbox`, `thread` and `field` follow the same method. Everything a
  later preset would otherwise rebuild (the example apps, the demo bar, the tests, the CI loop, the
  format document) is built once here and reused; only the identity, the screen, the data and the
  scenario are written per preset (§15).

---

## 1. Problem

USAGE.md §0 tells an app what it owns (the `data-*` axes and one `app.identity.css`) and gives a
blank brief template. Nothing in the kit shows a filled-in result. An app, or the agent building
it, starts from an empty file and usually leaves every axis at its default, so the app looks like
the kit's docs page.

A preset fixes that with a worked example: a brief, the identity file it leads to, and a real
screen that shows the identity doing its job. It is copied, never imported. Once copied it belongs
to the app, and a kit release never changes the app's look behind its back.

The preset has to be understood by someone who opens it, and adopted easily from each of the four
stacks the kit supports (vanilla, Vue, React, Blazor).

## 2. What ships

### 2.0 Shared by every preset (shipped in npm, each file listed in `files`)

| File | Content |
|---|---|
| `presets/README.md` | The preset format (§15): the table of presets (name, screen, primary, neutral, density), what a preset holds and where each stack's copy lives, the demo rule, how to adopt a preset in each stack, and the checklist for adding one. |
| `presets/demo-bar.js` | The demo bar of §8, written once for every preset page. Demo chrome only; never copied into an app. |

### 2.1 `presets/ledger/` (shipped in npm, each file listed in `files`)

| File | Content |
|---|---|
| `identity.css` | Owned tokens only (§3). Copied into an app as `app.identity.css`. |
| `fonts.css` | The one `@font-face` of the identity's font (§3.3), `font-display: swap`, a relative `url()`. Loaded before `identity.css`. |
| `fonts/plus-jakarta-sans.woff2` | Plus Jakarta Sans, variable, weights 200 to 800, Latin subset, from `@fontsource-variable/plus-jakarta-sans` 5.3.1. |
| `fonts/OFL.txt` | The font's licence, the SIL Open Font License 1.1, as the package ships it. |
| `index.html` | One responsive vanilla screen (§4 to §7) plus the demo bar (§8). |
| `data.js` | The vanilla data module (§4): sample data, `loadRegister`, `findJournal` and the write functions, a classic script so the page works over `file://`. The one file an adopter replaces. |
| `DESIGN.md` | The §0 brief template, every line filled, plus the reason for each decision (§3.4). |
| `README.md` | What the screen shows and why, how to open it in each stack, the demo bar's three groups, the data module to replace in each stack, and the region-to-wrapper table that §9.2 points to. |

There is **no new `exports` entry**. A preset is copied, so nothing imports it.

`index.html` links `../../dist/freeday.bundle.css`, then `fonts.css`, then `identity.css` (marked
`data-identity`), then its own `<style data-screen>` rules (§6), then `../demo-bar.js`. At the end of `<body>` it loads `data.js`, the inline rules script
(`LedgerRules`), `../../dist/freeday.js` and the page script. The relative paths work in the repo, on GitHub Pages
(`/freeday-ui-kit/presets/ledger/`) and in `node_modules/@cahyo-dimas/freeday/presets/ledger/`.
It carries the same inline SVG favicon as the other docs pages. The kit ships no fonts; the preset loads
its identity's one font from `fonts.css` beside the page, and makes no request to another origin and none
to a font service.

### 2.2 `examples/` (repo only, built in CI like the faktur examples)

**One app per stack, one page per preset.** Four presets as one app each would be twelve apps,
twelve lockfiles and twelve CI builds to keep current; one app per stack stays three for good.

| App | A preset in it |
|---|---|
| `examples/vue-presets` | host page `ledger.html`, code in `src/ledger/` (Vite multi-page) |
| `examples/react-presets` | host page `ledger.html`, code in `src/ledger/` (Vite multi-page) |
| `examples/blazor-presets` | host page `wwwroot/ledger.html`, code in `Pages/Ledger/`, the identity and the interop scripts (`identity.js`, `layout.js`, `focus.js`) in `wwwroot/ledger/` (one WebAssembly project, like `blazor-faktur`) |

- Each host page is what a real app's `index.html` is: it sets the axes on `<html>` and loads only
  its own preset's identity. Adopting means copying the preset's folders and the host page's
  `<html>` attributes and preset lines.
- Each preset folder holds its own copy of `identity.css` (byte-identical to the preset's, guarded,
  §10.1) and its own data module (§4). In Vue and React the rules module is named after the preset
  (`ledger.ts`), and every framework-free `.ts` and `.css` file (data, rules, layout, actions,
  accounts, feedback) is the same file in both apps.
- Vite builds every `*.html` in the app root as an entry, so a new preset adds a page and a folder,
  never config.
- **Blazor host pages are proven first.** One WebAssembly project serving several host pages, each
  routed to its own root page, is the one mechanism here no existing code demonstrates. The first
  plan task proves it (route, identity per page, zero console errors). If it does not hold, work
  stops and the structure goes back to the owner; there is no silent switch to another layout.

### 2.3 Kit changes in this release

Each change below closes a kit gap that no preset can work around without a hack: a CSS override,
or for item 7 a locally widened type. All are additive or fixes; item 3 changes how raw-markup
sticky tables paint a current or selected row.

1. **Current row in a table.** The kit paints `aria-current` on `.fdy-list__row` (master-detail,
   USAGE.md §7b) but not on a table row, and `FdyTable` has no way to mark the row whose detail is
   open.
   - CSS: `.fdy-table tbody tr[aria-current]` (not `"false"`, not empty) gets the same paint as the
     current list row: `--color-primary-soft` background and a 2px inset `--color-primary-strong`
     bar, the bar drawn on the row's first cell because a `<tr>` does not paint `box-shadow`
     reliably.
   - `FdyTable` gains `currentKey?: string | number` (Vue, React) and `object? CurrentKey`
     (Blazor). The row whose `rowKey` equals it renders `aria-current="true"`; no other row carries
     the attribute.
2. **Bottom nav region in `FdyAppShell`.** The shell reserves room for a `.fdy-bottomnav` only
   through `.fdy-app--has-bottomnav` on its root, and the React and Blazor shells cannot take a
   class.
   - A new **optional** region: Vue slot `bottomnav`, React prop `bottomnav?: ReactNode`, Blazor
     `RenderFragment? BottomNavContent`. The app passes its own `<nav class="fdy-bottomnav">`, as it
     does for `nav`.
   - When the region has content the shell renders it as its last child and adds
     `fdy-app--has-bottomnav`; when it has none, the shell renders exactly what it renders today. A
     bottom nav stays a choice: an app may use another phone navigation instead.
3. **One-line and frozen leading columns in the typed tables.** At 1280px, with the detail pane
   open, the register's eight columns do not fit, and a number such as `JV-2026-0009-R` broke at its
   hyphens into three lines.
   - CSS: `.fdy-table__nowrap` keeps a cell on one line; the table grows and its scroller takes the
     overflow.
   - `FdyTableColumn` gains `nowrap` and `freeze` (Vue, React; Blazor `Nowrap`, `Freeze`). `freeze`
     marks a leading run of columns with the kit's own freeze classes (`.fdy-table--sticky` on the
     table, `.fdy-table__freeze` on each cell, `--edge` on the last), measures the frozen header
     cells and sets each `--fdy-freeze-left`, again whenever one resizes (Blazor through
     `FreedayBlazor.freezeOn`). A frozen column after a plain one throws, naming it. The selection
     checkbox column is not frozen.
   - A frozen cell paints its own opaque surface, which hid the row's wash, so on the current row and
     on a selected row it now paints the wash over that surface. This holds for raw markup too.
   - The ledger freezes and keeps on one line Tanggal and No. in every stack; vanilla writes the
     classes itself and measures No.'s offset with one `ResizeObserver`.
4. **`.fdy-page__columns` and a hidden rail.** A rail hidden by one of the kit's display utilities
   (`.fdy-hide-below-lg`, `.fdy-hide-above-md`, `.fdy-hidden` and the rest) no longer counts as
   present at the widths where it is hidden, so `__main` takes its track. The detail pane carries
   `.fdy-hide-below-lg`, and between 960 and 1279px the register now gets the whole width. The
   exclusion lists sit in `:where()`, so every rule keeps its old specificity.
5. **Escape in a typed `FdyModal`** (Vue, React, Blazor). A dismissible modal reports every Escape
   to the app and stays open while the app keeps it open, so "Buang perubahan?" can be asked on
   every press. The modals handle the key on `keydown` on `window`, in the bubble phase, because
   Chrome honours a prevented `cancel` only once per user activation. An Escape that a nested
   picker or popover uses stays with that widget, and only a key from inside this dialog, not a
   nested one, counts.
6. **React `FdyModal` and nested dialogs.** The `cancel` and `close` of a nested dialog (a
   dialog-only `FdyCfl`) no longer reach the outer modal's handlers, so one Escape in a nested list
   no longer reports two closes.
7. **`closeLabel` in `FreedayToastOptions`.** `Freeday.toast()` reads `closeLabel` for the ×
   button's name, and `dist/freeday.d.ts` declares it as `closeLabel?: string`, so a typed app can
   pass "Tutup" without widening the type. The examples' typecheck is its test, and COMPONENTS.md
   already lists the option.
8. **Categorical tones on `.fdy-icon-chip`.** The avatar, chip and badge take `--tone-1` to `--tone-8`;
   the icon chip took only the level modifiers. `.fdy-icon-chip--tone-1` to `--tone-8` read the same
   `--tone-N-bg` and `--tone-N-ink` tokens, so the existing contrast gate covers them. The summary's four
   icons use them (§6).

Each change carries its own tests (browser for the paint, the layout and the Vue/React wrappers,
bUnit and the bridge's browser test for Blazor) and its COMPONENTS.md entries.

## 3. Identity

### 3.1 Axes on `<html>`

`data-primary="violet" data-neutral="slate" data-density="compact"`. No `data-theme`: the page
follows the OS and the demo bar can flip it. `data-style` stays at its default `soft`. `slate` is the
kit's default neutral, written out because `$neutrals` in `tokens.json` names it and the host page is
where an adopter reads the axes.

- **Violet.** On an accounting screen green already means posted or positive, so a green primary
  would read like a "Diposting" badge. Violet is used by no status colour (success green, danger red,
  warning amber, info sky), and it is far from the kit's azure default, which is the point of the
  preset: the components take an app's own colour.
- Violet and slate are already covered by `test/contrast.test.mjs` in both themes. The summary's own
  surfaces are measured in the browser (§10.2).

### 3.2 Density: compact on desktop, touch on a phone

Compact sets `--control-h` to 2rem (32px), too small for a phone (§8 of USAGE.md). At widths up to
the shell's nav breakpoint the screen sets `data-density="touch"` (44px) on `<html>`, and back to
`compact` above it, through `matchMedia`.

- The breakpoint is `breakpoints.nav` (721), the width at which `.fdy-app` swaps sidebar for
  drawer. It is **not** `md` (960).
- Vue and React import it from `@cahyo-dimas/freeday/breakpoints`.
- Vanilla writes the literal `(max-width: 720.98px)`. An ES module import fails under `file://`
  (module CORS), and agents open the page straight from `node_modules`, so an import would break
  the zero-error rule. A node test ties the literal to `breakpoints.nav` (§10.1).
- Blazor's interop file for the preset (`wwwroot/ledger/identity.js`) writes the same literal,
  guarded by the same test.
- The vanilla density switch carries the page's only demo hook: one line, marked `// demo: delete
  when copying`, that skips the switch when the demo bar has turned the identity off (§8).

### 3.3 `identity.css` and `fonts.css`

Literal values, owned tokens only, shadows in the four blocks of USAGE.md §0 in that order.
`--radius-full`, `--bw` and the focus ring are not touched, so chips and badges stay pills. The file
holds no at-rule: the font's `@font-face` lives in `fonts.css`, which every host page loads before
`identity.css`.

| Token | Value |
|---|---|
| `--font-display`, `--font-body`, `--font-mono` | `'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif` |
| `--radius-xs` / `-sm` / `-md` / `-lg` / `-xl` | `6px` / `8px` / `10px` / `14px` / `16px` |
| `--dur-fast` / `-base` / `-slow` | `120ms` / `180ms` / `240ms` |
| `--ease-standard` | `cubic-bezier(.25,1,.5,1)` |

Shadows, light (`:root` and `[data-theme="light"]`):

| Token | Value |
|---|---|
| `--shadow-1`, `--shadow-lift` | `0 1px 2px rgba(15,23,42,.06)` |
| `--shadow-2` | `0 1px 3px rgba(15,23,42,.08),0 1px 2px rgba(15,23,42,.04)` |
| `--shadow-3`, `--shadow-lift-hover` | `0 4px 8px -2px rgba(15,23,42,.10),0 2px 4px -2px rgba(15,23,42,.06)` |
| `--shadow-4` | `0 16px 32px -8px rgba(15,23,42,.22),0 4px 8px -4px rgba(15,23,42,.08)` |

Shadows, dark (the `prefers-color-scheme` block and `[data-theme="dark"]`): the same geometry in
`rgba(0,0,0,…)`, at .5 for `--shadow-1`, .5 and .4 for `--shadow-2`, .6 and .4 for `--shadow-3`, .7 and
.5 for `--shadow-4`; the lift tokens follow `--shadow-1` and `--shadow-3`. No element pairs a border with
a blur over 8px.

**One font.** Plus Jakarta Sans (Tokotype, OFL 1.1), one variable woff2, Latin subset, weights 200 to
800, about 27 kB, taken from the `@fontsource-variable/plus-jakarta-sans` package and served from the
preset's own `fonts/` folder with `font-display: swap`. It has tabular figures: under `.fdy-mono`
(`tabular-nums`) the ten digits measure the same advance in an amount cell, so columns of amounts line
up although `--font-mono` is no longer a monospace face. Bigger type on the screen comes from the kit's
own scale (`--text-2xl` and up); the `--text-*` scale is not changed, because it sets control heights.
Headings keep the kit's tracking tokens.

### 3.4 `DESIGN.md` brief (content to fill)

- **Who and the one task:** an accountant at a small or mid-size company reviews and posts the
  month's journals for one account.
- **Density:** compact on a desk, touch on a phone, because a phone is used to review and approve.
- **Mood:** vivid, exact, assured.
- **Axes:** `data-primary=violet data-neutral=slate data-style=soft`, theme follows the OS.
- **Type:** Plus Jakarta Sans for display, body and figures, self-hosted from one variable file;
  amounts keep tabular figures.
- **Shape and depth:** radius 6 to 16px; soft, short shadows, at most 8px of blur where there is also
  a border.
- **Screens:** the account register with a journal detail, archetype 2 master-detail (USAGE.md §7b).
- **One distinctive thing:** the summary reads as the ledger equation, Saldo awal + Total debit −
  Total kredit = Saldo akhir, the result on a violet surface.

Each line also says why: violet over the status colours, slate beside violet, one font for headings
and figures, the radius, and the equation.

## 4. Data

One data module per stack holds the sample data and the only function an adopter replaces with
their API. In-memory, deterministic, no real clock.

- **Company chip:** "PT Contoh Sejahtera". Users: "Rina" (accountant), "Budi" (supervisor). Every
  name is fictional; no client or project name appears anywhere.
- **Demo "today":** `2026-12-23`, a constant in the data module.
- **Periods:** December 2026 is open (12 journals touching the default account). November 2026 is
  closed (posted journals only). January 2027 is open and has no journals, which is how the empty
  state is reached without any demo switch.
- **Accounts (8):** `1-1100 Kas` (default), `1-1200 Bank`, `1-1300 Piutang usaha`, `2-1100 Utang usaha`,
  `4-1000 Pendapatan`, `6-1000 Beban gaji`, `6-2000 Beban sewa`, `6-3000 Beban listrik dan air`. Each
  carries its normal side (debit for 1 and 6, credit for 2 and 4) and an opening balance per period.
- **Journal:** number (`JV-2026-0001` onwards; a reversal adds `-R`), date, description, status
  (`draft`, `posted`, `reversed`), lines (account, debit, credit, note), created by and at, posted
  at, reversal link (both directions), reversal reason.
- **Loader:** `loadRegister(period, account, signal)` resolves after 400ms. It honours one query
  parameter, `?demo=`, read in the data module only:
  - `error`: the **first** load of the page rejects and later loads resolve, so "Coba lagi"
    recovers the way it would after a real network blip;
  - `slow`: resolves after 3000ms, long enough to see the loading state;
  - `empty`: resolves with no journals.

  Every preset's data module honours the same three values, so the demo bar (§8), the tests and every
  example reach each state the same way, and an adopter deletes the parameter together with the
  sample data when the API replaces this module. January 2027 is also genuinely empty, so the empty
  state is reachable without any demo parameter.
- **Lookup:** `findJournal(number, signal)` (Blazor `FindJournalAsync(number, token)`) resolves one
  journal from any period, with the loader's latency. A reversal link uses it to reach a journal
  outside the register shown (§7.3).
- **Writes:** `saveJournal(input)`, `postJournal(number)`, `deleteJournal(number)` and
  `reverseJournal(number, date, reason)` (Blazor: the same names with `Async`) change the in-memory
  journals, and each throws with its input in the message when the change is not allowed.

The data module is the one file an adopter replaces. The Vue and React modules are one TypeScript
file kept byte-identical in both apps (guarded). The Blazor one is C#; the browser parity test
(§10.2) proves it holds the same data.

## 5. Accounting rules

1. **Only posted journals move a balance.** The running balance, the closing balance and the footer
   totals count `posted` journals only. A reversed journal and its reversal are both posted, so
   together they net to zero.
2. A `draft` row shows its amounts and `—` in the balance column.
3. Running balance on a debit-normal account is opening + debit − credit; on a credit-normal
   account it is opening + credit − debit.
4. **Opening and closing balance always cover the whole period**, never the filtered rows.
5. While a search or a status chip narrows the rows, the running balance column is hidden (the
   `hidden` attribute, so it leaves the accessibility tree too) and a note says "Saldo berjalan
   disembunyikan selama filter aktif". The footer then shows Σ debit and Σ credit of the visible
   posted rows, labelled as such.
6. A journal's date must fall in an open period. Reversing a November journal dates the reversal in
   December.

### 5.1 Amount format

`Intl`'s accounting currency format does not give parentheses for `id` (it renders
`-Rp 1.250.000,00`), and C# with `CurrencyNegativePattern = 0` renders `(Rp1.250.000)`, so neither
standard route gives the same text in every stack. Each stack has one small pure function instead:

- the absolute value formatted with `Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })`
  (JS) or `ToString("#,0", CultureInfo.InvariantCulture).Replace(",", ".")` (C#, as
  `blazor-faktur` does). Blazor WebAssembly loads culture data in shards, so `id-ID` is not
  guaranteed to be present; the invariant culture always is;
- wrapped in parentheses when negative;
- no currency symbol in cells; the column headers read "Debit (Rp)", "Kredit (Rp)", "Saldo (Rp)".

`-1250000` in `id` renders `(1.250.000)` in all four stacks. Dates render `dd/MM/yyyy`, cut from
the ISO string, never through a month-name formatter, for the same reason. Status labels are
"Draf", "Diposting" and "Dibalik". Amount cells use `.fdy-table__num` in vanilla (right-aligned,
tabular) and `align: 'right'` with `mono` in the typed tables, which have no numeric-cell option
(NEXT-UP.md). The parentheses mark the sign, so colour is never the only signal.

## 6. Layout

All copy is Indonesian with `lang="id"`, like the faktur examples.

| Width | Layout |
|---|---|
| ≥ 1280 (`lg`) | sidebar, register table, and the detail in `.fdy-page__aside` inside `.fdy-page__columns` |
| 960 to 1279 | sidebar and register table; the detail opens in a right `.fdy-drawer` |
| 721 to 959 | static sidebar; the register is a `.fdy-list` (USAGE.md §8: below `md`); detail in a drawer |
| ≤ 720 | `.fdy-bottomnav` (4 destinations, through the §2.3 region in the typed shells), `.fdy-list`, detail in a drawer, "Jurnal baru" in `.fdy-actionbar`, touch density |

- Table and list switch with `fdy-hide-below-md` / `fdy-hide-above-md`.
- **Header:** title "Buku besar", the company chip, one primary action "Jurnal baru" (moves to the
  action bar on a phone).
- **Filter bar** (`.fdy-filterbar`): period (the month picker: `data-fdy-datepicker
  data-mode="month"` in vanilla, `FdyMonthpicker` typed), account (CFL), search, status chips
  (`data-fdy-chips`). It stacks on its own below `breakpoints.filterbar` (640); there is no filter
  drawer. Column filters are not used: their panel strings are English-only with no text props.
- **Calendar copy.** The month picker and the date pickers name their arrows, title buttons and
  empty field in Indonesian in every stack: "Bulan sebelumnya", "Bulan berikutnya", "Tahun
  sebelumnya", "Tahun berikutnya", "Rentang tahun sebelumnya", "Rentang tahun berikutnya", the title
  buttons "{label}, pilih bulan" and "{label}, pilih tahun" (Vue and React, whose titles take no
  placeholder: "Pilih bulan", "Pilih tahun"), the year grid title "{start} sampai {end}, kembali ke
  bulan" in vanilla and Blazor, and the placeholders "Pilih bulan" and "Pilih tanggal". The kit's
  defaults are English. Vanilla sets `data-fdy-text-*` and `data-placeholder`, Vue and React spread
  the props from `calendar.ts`, and Blazor passes the parameters from `LedgerCalendar.cs`.
- **Toast copy.** Every toast's × is named "Tutup" (`closeLabel`) in every stack, because the kit
  and the Blazor bridge default to "Close".
- **Table columns:** Tanggal, No., Keterangan, Debit (Rp), Kredit (Rp), Saldo (Rp), status, row
  menu. Rows are `.fdy-table__row--activatable`; the row whose detail is open carries
  `aria-current="true"` (§2.3). No pager: a month of one account fits one screen. Tanggal and No.
  are frozen and kept on one line (§2.3 item 3), so they stay in view while the register scrolls
  sideways at 1280px.
- **Vanilla table:** `.fdy-datatable` markup **without** `data-fdy-table`. The table enhancer reads
  its rows once at init, so a page that adds and changes rows renders them itself; search and chips
  are the page's own code. Row activation (click, Enter) is wired by the page, as on
  `docs/reference-screen.html`, and so is `[data-close]` in the modals, through one delegated
  handler that closes the nearest `dialog.fdy-modal`. The drawer's `[data-close]` is
  `freeday-drawer.js`'s own.
- **Summary, the ledger equation** (`id="summary"`, above the register at every width): `Saldo awal +
  Total debit − Total kredit = Saldo akhir`. It replaces a table footer: the kit styles no `tfoot`, and
  `FdyTable` has no footer slot. Markup, the same in every stack: a `<dl class="fdy-stats">` of four
  `.fdy-stat`; each `<dt class="fdy-stat__label">` holds the operator (`+`, `−` U+2212, `=`) in an
  `aria-hidden` span, the item's icon in a `.fdy-icon-chip--lg` with its own `--tone-N` (wallet tone 1,
  arrow-down-left tone 3, arrow-up-right tone 5, scale tone 7), and the label text, whose span carries
  `#summary-debit-label` and `#summary-credit-label`; each `<dd class="fdy-stat__value fdy-mono">`
  carries `data-total`. Values in `--text-2xl`. The screen's own rules (the page's `<style
  data-screen>`, each app's `screen.css`) put it on one surface, four across from `md` and two by two
  below it (never three and one), and "Saldo akhir" on `--color-primary-soft` with
  `--color-primary-strong` text. Each item puts its label at the top and its figure at the bottom, so
  the figures of a row line up however the labels wrap. Each operator's box is trimmed to the x-height
  (`text-box: trim-both ex alphabetic`), which centres its ink on the icon chip; a browser without
  `text-box` leaves it about 3px low. The surface is drawn by hand rather than with
  `.fdy-stats--boxed`, whose dividers assume a single row. The tones name a kind of figure, never a
  level; the semantic colours stay with the statuses.
- **Icons:** Lucide (ISC, four of them from Feather, MIT; the notices sit in one comment per icon
  module), stroke `currentColor`, `aria-hidden`, each beside text that says the same thing. Twelve:
  book-open, list-tree, chart-column and calendar in the sidebar (`.fdy-nav__icon`) and the bottom nav
  (`.fdy-bottomnav__icon`); plus in "Jurnal baru" (`.fdy-btn__icon`); wallet, arrow-down-left,
  arrow-up-right and scale in the summary; inbox, search-x and cloud-off in the empty, no-match and
  error states (`.fdy-state__icon`). Vanilla draws them from an `<svg hidden>` sprite with `<use>`,
  Vue and React from `icons.ts` (one file, the same in both apps) through `LedgerIcon`, Blazor from
  `LedgerIcons.cs`.
- **List row:** date and number, description, amount, balance, status.
- **Navigation:** Buku besar, Akun, Laporan, Periode. Only Buku besar is part of the example; the
  other three open a `.fdy-state` saying the page is not part of this example, so no link is dead.
- **Detail:** journal number and status badge (text, not colour alone), audit info (created by and
  at, posted at), journal lines with debit and credit totals, the reversal link when there is one,
  and the actions of §7.3. The drawer is fixed at the kit's `min(20rem, 82vw)`, so the journal
  lines are a `.fdy-list`, not a wide table, and the same markup serves pane and drawer. With nothing selected the desktop pane shows "Pilih transaksi untuk
  melihat jurnalnya".
- The detail pane is `<aside class="fdy-page__aside fdy-hide-below-lg" aria-label="Detail jurnal">`.
  It is named by `aria-label`, not `aria-labelledby`, because its title is empty until a journal is
  selected. Below 1280px the pane is hidden and gives the register its track (§2.3 item 4); vanilla
  moves `#detail` into the drawer, and the typed stacks render the pane only when wide.
- `aria-current` stays on the selected row after the drawer closes: the row is still the selection,
  whether or not its detail is on screen.

### 6.1 Rows that change

Actions add and change rows. Vanilla keeps the initial rows in the markup, so the finished markup
can be read and copied, and renders new or changed rows by cloning a native `<template>` row. The
typed examples render from state.

## 7. Flows

Every action changes the page state. No action only shows a "demo" message.

### 7.1 Selecting a journal

- Click or Enter on a row marks it (`aria-current="true"`) and fills the detail.
- Where the detail is a drawer, the drawer opens and focus moves to its title. Escape or the close
  button closes it and focus returns to the row that opened it, or to the journal's new row when an
  action re-rendered the rows while the drawer was open. The row keeps `aria-current`.

### 7.2 Filters and states (`docs/screen-states.md`)

- **Period or account changes:** while `loadRegister` runs the register shows its loading row,
  "Memuat transaksi…" (a `.fdy-table__state` cell with `role="status"` in vanilla, `loading` +
  `loadingText` on `FdyTable`); the list layout shows the same text as one status row. The loading
  state is a row in the register, not a box in `#register-state`.
- **Empty period** (January 2027): "Belum ada transaksi di Januari 2027" with "Jurnal baru".
- **No match** for search or chips: "Tidak ada transaksi yang cocok" with "Hapus filter".
- **Slow load** (`?demo=slow`): the same loading row, held for 3000ms.
- **Load error** (`?demo=error`): `.fdy-state--danger` with "Coba lagi", never the empty state
  (§14).
- Vue and React drive these with `useLoad`. Blazor has no such helper, so its page code-behind
  holds one load-state value (`LoadStatus`: `Loading`, `Error`, `Ready`) and one
  `CancellationTokenSource` per load; a newer load cancels the one before it.

### 7.3 Actions by status

The row menu and the detail show the same set.

| Status | Actions |
|---|---|
| Draft | Edit · Posting · Hapus |
| Posted | Balik jurnal · Salin sebagai baru |
| Posted, itself a reversal (`-R`) | Salin sebagai baru · Buka jurnal asal |
| Reversed | Buka jurnal pembalik |

A reversal cannot be reversed: undoing one means a new journal, which "Salin sebagai baru" starts.

- **Reversal links.** "Buka jurnal pembalik" and "Buka jurnal asal" select the linked journal. When
  it is in the register shown, it is selected as a row is. When it is not (a reversal dated in
  another month), the period switches to that journal's month, the account stays, the module's
  `findJournal` (Blazor `FindJournalAsync`) supplies its date, and the journal is selected once that
  register is back: its row current and in view, the pane or drawer showing it, focus on its title.
  A lookup is dropped when a newer one replaces it or when the reader selected something else in the
  meantime.
- **Busy.** No second action can start while a save, a post, a delete or a reversal runs, or
  while the register reloads after it: the detail's action buttons and the row menus' triggers are
  disabled (during a reload the loading row replaces the rows and their menus), and so are the
  journal form's buttons while it saves.
- **Saved outside the register.** When a saved, edited or reversed journal is not in the register
  that reloads after the change (another month, or no line on the account shown), nothing is
  selected: the detail pane returns to its prompt, the drawer closes, focus moves to `#main`, and
  the success toast names the journal's number.
- **Focus after a change is guarded.** The focus moves that follow a change check that their target
  exists and fall back to the next one (the detail title, the row, `#main`), so a journal that left
  the register never makes them throw.

### 7.4 Journal form (Jurnal baru, Edit, Salin sebagai baru)

One form in a `.fdy-modal`.

- **Fields:** date (`.fdy-datepicker`, must be in an open period), description (required), and
  lines of account (CFL), debit, credit and note. "Tambah baris" adds a line; each line has a remove
  button.
- **Amount inputs** are `.fdy-input` with `inputmode="decimal"`, not `type="number"`, so money gets
  no step buttons.
- **Validation** (`data-fdy-validate`; messages under the field they concern, screen-states §18):
  - at least two lines;
  - each line has exactly one of debit or credit, greater than zero;
  - a running Σ debit, Σ credit and difference sits at the foot of the form. Saving is blocked while
    the difference is not zero, with "Selisih Rp 250.000, debit dan kredit harus sama".
- **Defaults:** a new journal is dated the demo "today" with two empty lines. Edit loads the draft.
  "Salin sebagai baru" copies description and lines into a new draft dated the demo "today".
- **Buttons:** "Simpan sebagai draft" and "Simpan & posting". "Simpan & posting" runs the §7.5
  confirmation before it saves; rejecting it leaves the form open and unsaved. A journal that has no
  number yet is named "jurnal baru" there ("Posting jurnal baru?"). While saving, the pressed button
  carries `.fdy-spinner--sm`, and both save buttons and Batal are disabled, so a second click does
  nothing (§19). In vanilla × is disabled too. In the typed stacks × belongs to `FdyModal`, which
  cannot disable its close button (NEXT-UP.md), so there × and Escape do nothing while a save runs:
  the form's close handler returns at once. Vanilla ignores Escape the same way. The footer's
  buttons sit in `.fdy-page__actions`, which wraps, because `.fdy-modal__footer` does not and
  pushed Batal off a 390px screen.
- **After saving:** a toast names the journal ("JV-2026-0013 disimpan sebagai draft"), and the new or
  changed journal is selected: its row gets `aria-current` and is scrolled into view. Below 1280px
  the drawer is not opened for it; the reader opens it from the row.
- **Closing a changed form:** `Freeday.confirm` asks "Buang perubahan?" (§17).

### 7.5 Posting

`Freeday.confirm` with the consequence in numbers:

- details: "Rp 5.000.000 di 2 akun" and "Setelah diposting, jurnal tidak bisa diedit, hanya
  dibalik";
- accept label "Posting JV-2026-0012".

On accept: status becomes Posted, posted-at is filled, balances update, a toast names the journal.

### 7.6 Deleting a draft

`Freeday.confirm({ tone: 'danger' })`, accept label "Hapus JV-2026-0012", details give the number
of lines deleted with it. On accept: the row goes, the detail returns to its empty prompt, a toast
names the journal.

### 7.7 Reversing

A `.fdy-modal` form (`Freeday.confirm` has no input field):

- reversal date, default the demo "today", must be in an open period;
- reason, required.

On save: a new posted journal `JV-2026-0012-R` with debit and credit swapped; the original becomes
Reversed; each links to the other in the detail; a toast names both numbers.

## 8. Demo bar (vanilla pages only, `presets/demo-bar.js`)

One script shared by every preset page, loaded in `<head>` right after the identity link. It
renders a small bar above the screen: a `.fdy-alert--info` section marked `data-demo` and named
"Demo", with the title "Demo", the text "Bagian ini tidak ikut disalin ke aplikasi." and three chip
groups. README says the bar, the script and the one marked hook line are removed when copying; the
typed examples have no demo bar at all.

- **Skip link.** The page keeps its documented skip link inside `.fdy-app`, as a copied page needs
  it. At runtime `demo-bar.js` moves it to be the body's first child and puts the bar right after
  it, so the skip link stays the first tab stop.

- **Identity on/off** (Identitas: Aktif, Mati). Off reloads the page with `?identity=off`. On that load the script, which
  runs before the page's own code, removes the `link[data-identity]` stylesheet, restores the kit
  defaults on `<html>` (`data-primary="azure"`, `data-neutral="slate"`,
  `data-density="comfortable"`) and sets `data-demo-identity="off"`, which the one hook line of
  §3.2 reads. A reload, not a live toggle, so no listener is left running against the wrong state.
  On reloads without the parameter.
- **Theme** (Tema: Ikuti sistem, Terang, Gelap): set on `<html>` with no reload, and kept in the
  URL as `?theme=`, so the reloads of the other two groups carry it.
- **State** (Keadaan: Ideal, Kosong, Lambat, Galat). Each reloads with the matching `?demo=` value of §4, so it
  drives the real load and render path, never a fake render. "No match" is not in the bar; typing a
  search reaches it.
- Parameters combine (`?identity=off&demo=slow`), and the bar shows which are active.

No language switch: the copy is Indonesian only, and switching only the number and date format
under Indonesian text would confuse.

## 9. Stacks

### 9.1 Loading the identity

| Stack | How |
|---|---|
| Vanilla | `<link>` the bundle, then `app.identity.css` |
| Vue, React (Vite) | `import '@cahyo-dimas/freeday/css'`, then the identity (`./identity.css` in the example, `app.identity.css` in an app), then `import '@cahyo-dimas/freeday'` for the enhancers |
| Blazor | `<link>` the bundle, then the identity (`ledger/identity.css` here, `app.identity.css` in an app) and its density script `ledger/identity.js`, in the host page's `<head>` (`wwwroot/ledger.html` here, `wwwroot/index.html` in an app); `ledger/layout.js` and `ledger/focus.js` after `freeday-blazor.js` in `<body>` |

The axes go on `<html>` in each stack's host page; the density switch of §3.2 runs once at start
(`followDensity()` from `layout.ts` in Vue and React, before the app mounts).

### 9.2 Region to wrapper

The table of which kit class or typed wrapper draws each region (shell, register, filters, summary,
row menu, drawer, forms, confirm and toast) lives in `presets/ledger/README.md`, "Which wrapper
draws which region". Exact props, events and markup come from COMPONENTS.md. In Blazor, `FdyCfl`
takes `LoadPage` and `CflColumn(Header, Cell)`.

Where the typed wrappers differ, the screens follow them rather than patching the kit (the gaps are
in NEXT-UP.md):

- React `FdyModal` and `FdyDrawer` take no `id`, so `#journal-modal`, `#reverse-modal` and
  `#detail-drawer` sit on a wrapper `div` in React and Blazor; Vue puts them on the component.
- React `FdyMenu` has no click prop, so the row menu sits in a `div` that stops the click before it
  reaches the row. Blazor's actions cell stops both click and keydown, because `FdyTable`'s row
  keydown cannot tell an inner control from the row.
- Blazor's host page has `<base href="/">`, so every hash link carries the page's own address
  before the hash and an `@onclick`, since Blazor raises no `LocationChanged` for a same-page hash.
  `FdyTable` owns the rows, so focus and scroll moves that need a row go through
  `wwwroot/ledger/focus.js`.
- Blazor `FdyMonthpicker` and `FdyDatepicker` take `Label` (an aria-label) where Vue and React take
  `ariaLabelledby`, and Blazor `FdyCfl` has no `Id`, so a journal line's account field is named by
  `AriaLabelledby` and its error is not tied to it.

### 9.3 DOM contract (one scenario, four stacks)

The browser scenario of §10.2 runs unchanged on every stack, so every stack renders these hooks.
They are ordinary ids and attributes an app would have anyway; none mentions a demo or a test.

| Hook | Element |
|---|---|
| `#period`, `#account` | the period month picker and the account choose-from-list, each with the kit's own parts inside |
| `#register` | the register table (≥ 960); rows are found by the text of their No. cell, columns by their header text |
| `#register-list` | the register list (< 960); each row's `.fdy-list__row` |
| `#register-state` | the box that holds the empty, no-match and error states; loading is a row in `#register` and `#register-list` (§7.2) |
| `#summary [data-total="opening"\|"debit"\|"credit"\|"closing"]` | the four summary figures |
| `#search`, `#status-chips [data-value="draft"\|"posted"\|"reversed"]` | search and status chips |
| `#detail-pane`, `#detail` | the pane beside the register (≥ 1280, `aria-label="Detail jurnal"`), and the detail itself, in that pane or in the drawer titled "Detail jurnal" |
| `#detail-title`, `#detail-status` | the open journal's number and status text, in pane or drawer |
| `[data-action="edit"\|"post"\|"delete"\|"reverse"\|"copy"\|"open-reversal"\|"open-original"\|"new"\|"retry"\|"clear-filters"]` | action buttons in the detail and in the states |
| row menu items `[data-key]` | the same action names, in each table row's menu (the attribute the typed menus render from their item keys) |
| `#new-journal` (header), `#new-journal-mobile` (action bar) | the primary action |
| `#journal-form`, `#jf-desc`, `[data-line]` with `input[data-field="debit"\|"credit"]`, `#jf-diff`, `#jf-save-draft`, `#jf-save-post`, `#jf-add-line` | the journal form |
| `#reverse-form`, `#rv-reason`, `#rv-save` | the reversal form |
| `#journal-modal`, `#reverse-modal`, `#detail-drawer` | the two modals and the drawer: the dialog itself in vanilla and Vue, a wrapper `div` around it in React and Blazor (§9.2) |

The running balance column, when filters hide it, is absent from the accessibility tree in every
stack: `hidden` on its cells in vanilla, the column dropped from `columns` in the typed tables.

## 10. Verification

### 10.1 `node --test`: new `test/presets.test.mjs`

Every check runs over each subdirectory of `presets/`, so a new preset is covered the moment its
folder exists.

1. **Identity contract.** Each preset's `identity.css` declares only owned custom properties
   (`--font-*`, `--weight-*`, `--tracking-*`, `--radius-xs` to `--radius-xl`, `--shadow-1` to
   `--shadow-4`, `--shadow-lift`, `--shadow-lift-hover`, `--dur-*`, `--ease-*`); its selectors are
   only the four scopes of USAGE.md §0, with the shadow blocks in that order; `--radius-full`,
   `--bw` and `--focus-*` are rejected, and so is any at-rule. Written so that sub-project C's
   `check_identity` can reuse it. A font the identity names first (a quoted family in a `--font-*`
   token) must be self-hosted: `fonts.css` holds only `@font-face` rules, the family has one with
   `font-display: swap` and a relative `url()` to a file in the preset, and `fonts/OFL.txt` is there.
2. **Copies match.** Each preset's `identity.css`, `fonts.css` and every file under `fonts/` in the
   three example apps is byte-identical to the preset's; each app's `screen.css` holds the same rules
   as the page's `<style data-screen>`; every framework-free module and stylesheet in its Vue and React
   folders (a `.css`, or a `.ts` that imports neither `vue` nor `react`, `icons.ts` among them) is
   byte-identical between the two apps.
3. **Breakpoint literals.** Every media query literal in a preset page, a Blazor interop file or
   stylesheet, or a Vue or React preset stylesheet sits
   on `tokens/breakpoints.mjs`: a `min-width` equals a breakpoint, a `max-width` a breakpoint −
   0.02px (`nav` and `lg` for ledger).
4. **Classes exist.** Every preset page joins the files that the existing `classesInHtml` check in
   `test/docs.test.mjs` covers.
5. **Brief filled.** Every line of the §0 template in each preset's `DESIGN.md` has content.
6. **Shipped.** Every file under `presets/` (`presets/README.md`, `presets/demo-bar.js` and each
   preset's files, eight for ledger with its font) is listed in `package.json` `files`, one by one, and every `presets/` entry
   there is a file on disk.
7. **Complete.** `presets/README.md` and `presets/demo-bar.js` exist, and each preset has the five
   files every preset needs (`index.html`, `identity.css`, `DESIGN.md`, `README.md`, `data.js`), plus
   its font files when it has a font, which item 6 counts (eight files for ledger); in Vue and React a
   host page `<name>.html` and `src/<name>/` with `identity.css`, `data.ts`
   and the rules module `<name>.ts`; in Blazor `wwwroot/<name>.html`, `wwwroot/<name>/identity.css`,
   `Pages/<Name>/<Name>.razor` and the data module `Pages/<Name>/<Name>Data.cs`; a scenario file
   `browser/preset-<name>.mjs` listed in `test:browser`; and a row in the `presets/README.md` table.
   A `browser/preset-*.mjs` with no preset (other than `preset-targets.mjs`) fails it too. A step
   forgotten when adding a preset turns this test red.
8. **No external request.** No `href` or `src` in a preset page or a host page, and no `url()` or
   `@import` in a preset stylesheet or an app's copy of one, starts with `http:`, `https:` or `//`.
9. **Demo stays in the demo.** Outside `presets/demo-bar.js`, `data-demo` markup and the marked hook
   line, no preset page or example file mentions `demo`, except the data module's `?demo=`
   handling.
10. **Versions agree.** The example apps that use npm declare the same ranges for `vue`,
    `react`, `react-dom`, `vite` and `typescript` as each other where both use them, the same
    major as the root `devDependencies` for `vue`, `react` and `react-dom`, and exactly the
    `typescript` and `vue-tsc` versions `tools/vue-strict` pins (vue-tsc does not run on the
    root's TypeScript 7).

### 10.2 Browser: shared `browser/preset-targets.mjs`, per-preset `browser/preset-ledger.mjs`

`browser/preset-targets.mjs` is written once for every preset. It builds `vue-presets` and
`react-presets` and publishes `blazor-presets` (`dotnet publish`), each once per run, serves the
outputs and the repo over HTTP, and gives each preset scenario its targets:

| Target | URL |
|---|---|
| vanilla over HTTP | `/presets/<name>/` |
| vanilla over `file://` | `presets/<name>/index.html`, as an agent opens it from `node_modules` |
| Vue, React, Blazor | `/<name>.html` in each built app |

The Blazor target skips when `dotnet` is missing (as `browser/blazor-server.mjs` does). Running a
Blazor WebAssembly app is new infrastructure: no existing test does it.

`browser/preset-ledger.mjs` holds the ledger scenario. Real CDP mouse and keyboard only.

Assertions, per target:

- zero errors (`p.errors`: exceptions, `console.error`, failed resources) at 1280px and 390px, on
  every target including `file://`;
- identity applied: violet and slate on `<html>`, radius and shadow read as `identity.css` sets them;
  controls 32px at 1280px, 44px at 390px; the title's font is Plus Jakarta Sans, its face loaded;
  every sidebar item (1280px) and bottom-nav item (390px) holds an icon; the summary shows `+ − =` in
  order;
- the summary is four across at 1280, 1000 and 960px and two by two at 959, 800 and 390px;
- at 390, 800 and 1280px, and with a status filter on at 960 and 390px (where the middle labels read
  "(terlihat)"), the figures of one row end within 1px of each other, no label is cut, and each
  operator's ink centre is within 1px of its icon chip's centre;
- the summary's labels, operators, figures and icons measure at least 4.5:1 against what is behind them
  in light and in dark, each icon chip has its own tone, and "Saldo akhir" sits on
  `--color-primary-soft` with `--color-primary-strong` figures;
- layout tier at 1280, 1000, 800 and 390px matches §6;
- row click opens the detail; on a phone Escape closes the drawer and focus returns to the row;
- journal form: unbalanced lines block saving with the difference message; balanced lines save a
  draft, the toast names it, the row is selected, and the balance does **not** move;
- posting confirms, then the status reads "Diposting" and the balance moves;
- reversing requires a reason, adds the `-R` row, marks the original Reversed, and the closing
  balance returns to its value before the original was posted;
- a status chip hides the running balance column while opening and closing balances stay the same;
- empty (January 2027) and error (`?demo=error`) states render, and "Coba lagi" recovers;
- **parity:** every target is checked against the same expected text, row by row and cell by cell
  (the Kas and Bank registers and the summary), so the four stacks render the same text.
  This is where the amount format of §5.1 is tested: Bank's negative balances render in parentheses,
  `(5.500.000)` and `(500.000)`, in every stack. The vanilla function lives in the page's inline
  script, so the browser test is the one place all four can be checked against each other.

Vanilla only:

- with identity off, radius, shadow, primary, neutral and density read the kit defaults at 1280px
  and 390px, and resizing across 721px leaves density at `comfortable`;
- the page as an app holds it after copying (`?as-copied`: the repository server drops the
  `demo-bar.js` tag and the one marked hook line) loads with zero errors at 1280px and 390px, keeps
  its skip link as the first child of `.fdy-app`, and the row-to-detail flow works. That proves the
  copied code does not lean on the demo bar;
- the demo bar switches the theme in place and the state by reload, keeps the theme across that
  reload, and keeps the skip link the first tab stop.

Every assertion is seen red once with a deliberate mutation before it counts.

### 10.3 CI (`.github/workflows/ci.yml`)

Next to the faktur lines, once per stack, not once per preset: `npm ci`, `typecheck` and `build`
for `examples/vue-presets` and `examples/react-presets`; `dotnet build examples/blazor-presets
-warnaserror`. The browser job runs every `browser/preset-*.mjs` through `test:browser`. A new
preset adds no CI line.

## 11. Docs

All prose goes through `/humanizer:humanizer`.

- `presets/README.md`: the format document of §15, with ledger as the first row.
- `presets/ledger/README.md`: the ledger guide of §2.1.
- USAGE.md §0: after the brief template, a pointer to `presets/`, with `ledger` as the first
  worked example.
- `docs/agent-onboarding.md`: before the identity step, a pointer telling the agent to check
  `presets/README.md` for a preset that fits; and a `presets/` row in the table of what ships.
- `README.md` and `README.id.md`: one line in the docs list at the top.
- `docs/index.html`: a link "Preset ledger" to `../presets/ledger/`, beside the reference screen
  link.
- NEXT-UP.md: the B2 row records ledger done and not yet released, and `inbox`, `thread`, `field`
  waiting for demand. §2 gets one row for each kit gap the preset found, in planning (§14) and while
  building, the faktur examples' TypeScript `^5.6` against the root's `^7` among them.
- CHANGELOG.md: the entries under `## [Unreleased]`; they take the version number, and HANDOFF.md
  its paragraph, at the release (§12).

## 12. Release

- Version **4.8.0**. Before the tag: the full `node --test` gate, both typechecks,
  `npm pack --dry-run --ignore-scripts` (seven more files), and `test:browser` green locally under
  headful Chrome.
- The tag only with the owner's go-ahead, through `git push origin main --follow-tags`.
- After publish: npm↔git byte parity, and `presets/ledger/` on Pages loaded in headful Chrome at
  desktop and phone widths with zero errors.

## 13. Build order

1. The kit changes of §2.3, each with its tests and COMPONENTS.md entries, before the stack that
   depends on it.
2. The Blazor host-page proof of §2.2, since the structure depends on it. (A scratch spike on
   2026-12-23 already showed one net10 WebAssembly project serving `ledger.html` and `inbox.html`,
   each routed to its own `@page "/<name>.html"`, each keeping its own `<html>` attributes, with no
   console error. The repo task makes it real.)
3. The shared pieces: `presets/README.md`, `presets/demo-bar.js`, `test/presets.test.mjs`,
   `browser/preset-targets.mjs`, the three empty example apps and their CI lines.
4. Vanilla ledger, the reference every other stack is compared with.
5. Vue, React, Blazor, each passing the §10.2 scenario before the next starts.
6. Docs and release.

## 14. Not in this spec

- The other three presets (`inbox`, `thread`, `field`). They follow the format of §15.
- Print (the kit has no print stylesheet; a "Cetak" button would be a dead action).
- CSV export, a `#JV-…` deep link, undo. Added when an app asks.
- A language switch and English copy.
- Any kit change beyond §2.3. Every other gap goes to NEXT-UP.md §2, never into the preset. Listed
  there: the drawer has one fixed width; `.fdy-spinner--sm` on a solid primary button barely shows;
  the raw table enhancer cannot take rows added after init; the raw CFL reads static rows only;
  `docs/reference-screen.html` carries a stale comment about Indonesian table strings; the faktur
  examples' `env.d.ts` declares `@cahyo-dimas/freeday` untyped, hiding the `window.Freeday` types;
  the faktur examples declare TypeScript `^5.6` against the root's `^7`; the modal footer does not
  wrap; the typed wrappers' API gaps of §9.2; the English `aria-label` of the CFL results table;
  the Vue and React calendar titles, which cannot name the period shown; and the success toast
  covering the detail's actions at 1280px.

## 15. The preset format (what `inbox`, `thread` and `field` reuse)

Written into `presets/README.md` as the contract for every later preset.

**Written per preset:**

- `presets/<name>/` with `identity.css`, `index.html`, `data.js`, `DESIGN.md`, `README.md`;
- in each example app, the host page `<name>.html` and the preset's folder: `src/<name>/` in Vue
  and React (with its rules module `<name>.ts`), `Pages/<Name>/` and `wwwroot/<name>/` in Blazor,
  each with its copy of `identity.css` and its data module;
- each file of `presets/<name>/` listed in `package.json` `files`;
- `browser/preset-<name>.mjs`, the scenario, listed in `test:browser`;
- one row in the `presets/README.md` table (name, screen, primary, neutral, density).

**Reused as is:** the three example apps, `presets/demo-bar.js`, `browser/preset-targets.mjs`,
`test/presets.test.mjs`, the CI lines.

**Rules every preset keeps:**

1. Copied, never imported: no `exports` entry.
2. One identity per page; the axes on `<html>` of the host page.
3. Demo chrome only in vanilla pages, marked `data-demo`, plus at most one marked hook line; typed
   examples carry none.
4. One data module per stack is the only replace point, honouring `?demo=error|slow|empty`.
5. No external request (a font is a file in the preset, never a font service), zero errors over HTTP and `file://`.
6. Every action changes state; no dead or demo-only action.
7. Copy in Indonesian with `lang="id"`, until a preset needs otherwise and says why.
8. A kit gap found while building a preset goes to NEXT-UP.md, never into the preset.

**Not generalised:** domain rules (the ledger amount format stays in ledger), scenario steps, and
data. There is no preset generator and no scenario DSL; the completeness test of §10.1 is what keeps
a new preset from missing a step.
