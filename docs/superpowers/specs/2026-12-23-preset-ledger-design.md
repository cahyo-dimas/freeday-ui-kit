# Freeday: identity preset `ledger`, the B2 pilot (Design Spec)

- **Status:** Draft 2026-12-23, awaiting owner review.
- **Date:** 2026-12-23
- **Kit version at writing:** 4.7.2. Target release: **4.8.0** (new shipped files, no API change).
- **Branch:** `feat/preset-ledger`
- **Sub-project B2, pilot.** B2 is four identity presets (`ledger`, `inbox`, `thread`, `field`). The
  owner chose to build one first through release, then the other three in the same format.
  `ledger` is that one. Builds on 3.21.0 (identity contract, USAGE.md §0) and 3.22.0 (touch
  density, action bar, mobile doctrine, USAGE.md §8).
- **Trigger:** owner request, 2026-12-23. No consuming app asked for it; waiting for one takes too
  long.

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

### 2.1 `presets/ledger/` (shipped in npm, each file listed in `files`)

| File | Content |
|---|---|
| `identity.css` | Owned tokens only (§3). Copied into an app as `app.identity.css`. |
| `index.html` | One responsive vanilla screen (§4 to §7) plus the demo bar (§8). |
| `DESIGN.md` | The §0 brief template, every line filled, plus the reason for each decision (§3.4). |
| `README.md` | How to adopt in each stack, the region-to-wrapper table (§9.2), what the demo bar is and that it is dropped when copying. |

There is **no new `exports` entry**. A preset is copied, so nothing imports it.

`index.html` links `../../dist/freeday.bundle.css`, then `identity.css`, then the enhancers it
uses from `../../dist/`. The relative paths work in the repo, on GitHub Pages
(`/freeday-ui-kit/presets/ledger/`) and in `node_modules/@cahyo-dimas/freeday/presets/ledger/`.
It carries the same inline SVG favicon as the other docs pages, and the same comment about fonts
not being shipped. The preset loads no fonts and makes no external request.

### 2.2 `examples/` (repo only, built in CI like the faktur examples)

`examples/vue-ledger`, `examples/react-ledger`, `examples/blazor-ledger`: the same screen and the
same flows through the typed wrappers. Each holds its own copy of `identity.css`, byte-identical to
`presets/ledger/identity.css` (guarded, §10.1). The Blazor example is WebAssembly, like
`blazor-faktur`.

## 3. Identity

### 3.1 Axes on `<html>`

`data-primary="indigo" data-neutral="grey" data-density="compact"`. No `data-theme`: the page
follows the OS and the demo bar can flip it. `data-style` stays at its default `soft`.

- **Indigo, not emerald.** Emerald `#059669` and `--color-success` green `#16a34a` are both green.
  On an accounting screen green already means posted or positive, so a green primary button and a
  green "Posted" badge would read alike. Indigo is used by no status colour (success green, danger
  red, warning amber, info sky).
- Indigo and grey are already covered by `test/contrast.test.mjs` in both themes. No new contrast
  test.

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
- Blazor's `wwwroot` interop file writes the same literal, guarded by the same test.

### 3.3 `identity.css`

Literal values, owned tokens only, shadows in the four blocks of USAGE.md §0 in that order.
`--radius-full`, `--bw` and the focus ring are not touched. Body and mono fonts stay the kit's
(IBM Plex Sans and JetBrains Mono, both with `tnum`).

| Token | Value |
|---|---|
| `--font-display` | `'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, sans-serif` |
| `--radius-xs` / `-sm` / `-md` / `-lg` / `-xl` | `2px` / `2px` / `3px` / `4px` / `6px` |
| `--dur-fast` / `-base` / `-slow` | `80ms` / `120ms` / `180ms` |

Shadows, light (`:root` and `[data-theme="light"]`):

| Token | Value |
|---|---|
| `--shadow-1` | `0 1px 0 rgba(16,14,30,.06)` |
| `--shadow-2` | `0 1px 2px rgba(16,14,30,.06)` |
| `--shadow-3` | `0 4px 12px -2px rgba(16,14,30,.12),0 1px 2px rgba(16,14,30,.08)` |
| `--shadow-4` | `0 16px 32px -8px rgba(16,14,30,.20),0 2px 6px rgba(16,14,30,.08)` |
| `--shadow-lift`, `--shadow-lift-hover` | same as `--shadow-1` |

Shadows, dark (the `prefers-color-scheme` block and `[data-theme="dark"]`):

| Token | Value |
|---|---|
| `--shadow-1` | `0 1px 0 rgba(0,0,0,.5)` |
| `--shadow-2` | `0 1px 2px rgba(0,0,0,.5)` |
| `--shadow-3` | `0 6px 16px -2px rgba(0,0,0,.6),0 1px 2px rgba(0,0,0,.5)` |
| `--shadow-4` | `0 20px 40px -8px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.5)` |
| `--shadow-lift`, `--shadow-lift-hover` | same as `--shadow-1` |

Why `--shadow-1` is a hairline and not `none`: the `.fdy-switch` thumb reads it
(`src/components/selection.css`), and without it the thumb loses its edge against the track.
Tables read it too, and a hairline suits them. Depth comes from borders; only overlays (popover,
drawer, modal) keep a visible shadow, so they still sit above the screen.

### 3.4 `DESIGN.md` brief (content to fill)

- **Who and the one task:** an accountant at a small or mid-size company reviews and posts the
  month's journals for one account.
- **Density:** compact on a desk, touch on a phone, because a phone is used to review and approve.
- **Mood:** exact, quiet, paper-like.
- **Axes:** `data-primary=indigo data-neutral=grey data-style=soft`, theme follows the OS.
- **Type:** IBM Plex Sans for display and body, JetBrains Mono for amounts, both with tabular
  figures.
- **Shape and depth:** radius 2 to 6px; borders carry depth, shadows only on overlays.
- **Screens:** the account register with a journal detail, archetype 2 master-detail (USAGE.md §7b).
- **One distinctive thing:** negative amounts in parentheses, right-aligned in mono, with a running
  balance on every posted row.

Each line also says why, including the rejected emerald (§3.1).

## 4. Data

One data module per stack holds the sample data and the only function an adopter replaces with
their API. In-memory, deterministic, no real clock.

- **Company chip:** "PT Contoh Sejahtera". Users: "Rina" (accountant), "Budi" (supervisor). Every
  name is fictional; no client or project name appears anywhere.
- **Demo "today":** `2026-12-23`, a constant in the data module.
- **Periods:** December 2026 is open (12 journals touching the default account). November 2026 is
  closed (posted journals only). January 2027 is open and has no journals, which is how the empty
  state is reached without any demo switch.
- **Accounts:** `1-1100 Kas` (default), `1-1200 Bank`, `1-1300 Piutang usaha`, `2-1100 Utang usaha`,
  `4-1000 Pendapatan`, `6-1000 Beban gaji`, `6-2000 Beban sewa`. Each carries its normal side
  (debit for 1 and 6, credit for 2 and 4) and an opening balance per period.
- **Journal:** number (`JV-2026-0001` onwards; a reversal adds `-R`), date, description, status
  (`draft`, `posted`, `reversed`), lines (account, debit, credit, note), created by and at, posted
  at, reversal link (both directions), reversal reason.
- **Loader:** `loadRegister(period, account, signal)` resolves after 400ms. If the page URL
  has `?demo=error` it rejects instead. That query is read in the data module only, so the error
  state is reachable from the demo bar, from tests, and from each example, and an adopter deletes it
  together with the sample data.

The Vue and React data modules are one TypeScript file kept byte-identical in both examples
(guarded). The Blazor one is C#; the browser parity test (§10.2) proves it holds the same data.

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

- the absolute value formatted with `Intl.NumberFormat(lang, { maximumFractionDigits: 0 })` (JS) or
  `ToString("N0", culture)` (C#);
- wrapped in parentheses when negative;
- no currency symbol in cells; the column headers read "Debit (Rp)", "Kredit (Rp)", "Saldo (Rp)".

`-1250000` in `id` renders `(1.250.000)` in all four stacks. Amount cells use `.fdy-table__num`
(right-aligned, tabular). The parentheses mark the sign, so colour is never the only signal.

## 6. Layout

All copy is Indonesian with `lang="id"`, like the faktur examples.

| Width | Layout |
|---|---|
| ≥ 1280 (`lg`) | sidebar, register table, and the detail in `.fdy-page__aside` inside `.fdy-page__columns` |
| 960 to 1279 | sidebar and register table; the detail opens in a right `.fdy-drawer` |
| 721 to 959 | static sidebar; the register is a `.fdy-list` (USAGE.md §8: below `md`); detail in a drawer |
| ≤ 720 | `.fdy-bottomnav` (4 destinations), `.fdy-list`, full-width drawer, "Jurnal baru" in `.fdy-actionbar`, touch density |

- Table and list switch with `fdy-hide-below-md` / `fdy-hide-above-md`.
- **Header:** title "Buku besar", the company chip, one primary action "Jurnal baru" (moves to the
  action bar on a phone).
- **Filter bar** (`.fdy-filterbar`): period (`.fdy-monthpicker`), account (CFL), search, status
  chips. It stacks on its own below `breakpoints.filterbar` (640); there is no filter drawer.
- **Table columns:** Tanggal, No., Keterangan, Debit (Rp), Kredit (Rp), Saldo (Rp), status, row
  menu. Rows are `.fdy-table__row--activatable`. The column chooser is not shown on a phone.
- **Footer:** opening balance, Σ debit, Σ credit, closing balance. On the list layout the same four
  figures sit as a summary above the list.
- **List row:** date and number, description, amount, balance, status.
- **Navigation:** Buku besar, Akun, Laporan, Periode. Only Buku besar is part of the example; the
  other three open a `.fdy-state` saying the page is not part of this example, so no link is dead.
- **Detail:** journal number and status badge (text, not colour alone), audit info (created by and
  at, posted at), journal lines with debit and credit totals, the reversal link when there is one,
  and the actions of §7.3. With nothing selected the desktop pane shows "Pilih transaksi untuk
  melihat jurnalnya".
- The detail region is an `<aside aria-labelledby>` pointing at its title.

### 6.1 Rows that change

Actions add and change rows. Vanilla keeps the initial rows in the markup, so the finished markup
can be read and copied, and renders new or changed rows by cloning a native `<template>` row. The
typed examples render from state.

## 7. Flows

Every action changes the page state. No action only shows a "demo" message.

### 7.1 Selecting a journal

- Click or Enter on a row marks it (`aria-current="true"`) and fills the detail.
- Where the detail is a drawer, the drawer opens and focus moves to its title. Escape or the close
  button closes it and focus returns to the row that opened it.

### 7.2 Filters and states (`docs/screen-states.md`)

- **Period or account changes:** a skeleton while `loadRegister` runs, then the rows.
- **Empty period** (January 2027): "Belum ada transaksi di Januari 2027" with "Jurnal baru".
- **No match** for search or chips: "Tidak ada transaksi yang cocok" with "Hapus filter".
- **Load error** (`?demo=error`): `.fdy-state--danger` with "Coba lagi", never the empty state
  (§14).
- Vue and React drive these with `useLoad`. Blazor has no such helper, so its page code-behind
  holds one load-state value with the same four states (`idle`, `loading`, `error`, `ready`).

### 7.3 Actions by status

The row menu and the detail show the same set.

| Status | Actions |
|---|---|
| Draft | Edit · Posting · Hapus |
| Posted | Balik jurnal · Salin sebagai baru |
| Reversed | Buka jurnal pembalik |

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
  confirmation before it saves; rejecting it leaves the form open and unsaved. While saving, the pressed button is
  disabled with `.fdy-spinner--sm`, so a second click does nothing (§19).
- **After saving:** a toast names the journal ("JV-2026-0013 disimpan sebagai draft"), the new or
  changed row is selected and scrolled into view.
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

## 8. Demo bar (vanilla page only)

A small bar above the screen marked `data-demo`. README says it is removed when copying.

- **Identity on/off.** Off disables the `identity.css` link **and** restores the kit defaults
  (`data-primary="azure"`, `data-neutral="slate"`, `data-density="comfortable"`, the density
  `matchMedia` paused). On restores both.
- **Theme:** light / dark / follow the OS.
- **State:** ideal, empty, no match, loading, error. Each drives the real code path (January 2027,
  a search with no match, a long load, `?demo=error`), not a fake render.

No language switch: the copy is Indonesian only, and switching only the number and date format
under Indonesian text would confuse.

## 9. Stacks

### 9.1 Loading the identity

| Stack | How |
|---|---|
| Vanilla | `<link>` the bundle, then `app.identity.css` |
| Vue, React (Vite) | `import '@cahyo-dimas/freeday/css'`, then `import './app.identity.css'` |
| Blazor | `<link>` the bundle, then `app.identity.css`, in `wwwroot/index.html` |

The axes go on `<html>` in each stack's host page; the density switch of §3.2 runs once at start.

### 9.2 Region to wrapper

| Region | Vanilla | Vue / React / Blazor |
|---|---|---|
| Shell, sidebar, bottom nav | `.fdy-app`, `.fdy-bottomnav` | `FdyAppShell` |
| Register | `.fdy-datatable` | `FdyTable` with `rowActivatable` |
| Filters | `.fdy-filterbar` | `FdyTableFilter`, `FdyMonthpicker`, `FdyCfl` |
| Footer totals | `.fdy-table` footer | `FdyTableFooter` |
| Row menu | `.fdy-menu` | `FdyMenu` |
| Detail drawer | `.fdy-drawer` | `FdyDrawer` |
| Journal and reversal forms | `.fdy-modal` | `FdyModal` |
| Confirm, toast | `Freeday.confirm`, `Freeday.toast` | the same globals; Blazor through `freeday-blazor.js` |

Exact props, events and markup are taken from COMPONENTS.md during planning, not invented here.

## 10. Verification

### 10.1 `node --test`: new `test/presets.test.mjs`

1. **Identity contract.** `presets/ledger/identity.css` declares only owned custom properties
   (`--font-*`, `--weight-*`, `--tracking-*`, `--radius-xs` to `--radius-xl`, `--shadow-1` to
   `--shadow-4`, `--shadow-lift`, `--shadow-lift-hover`, `--dur-*`, `--ease-*`); its selectors are
   only the four scopes of USAGE.md §0, with the shadow blocks in that order; `--radius-full`,
   `--bw` and `--focus-*` are rejected. Written so that sub-project C's `check_identity` can reuse
   it.
2. **Copies match.** The `identity.css` in each example is byte-identical to the preset's; the Vue
   and React data modules are byte-identical to each other.
3. **Breakpoint literal.** The density media query literal in `presets/ledger/index.html` and in the
   Blazor interop file equals `breakpoints.nav` − 0.02px.
4. **Classes exist.** `presets/ledger/index.html` joins the files that the existing `classesInHtml`
   check in `test/docs.test.mjs` covers.
5. **Brief filled.** Every line of the §0 template in `presets/ledger/DESIGN.md` has content.
6. **Shipped.** The four preset files are in `package.json` `files`.

### 10.2 Browser: new `browser/ledger.mjs`, added to `test:browser`

One scenario, run against four targets: the vanilla page, the built `vue-ledger`, the built
`react-ledger`, and the published `blazor-ledger`. Real CDP mouse and keyboard only.

- **Blazor target:** `dotnet publish` the example once in `before`, serve the output over HTTP with
  the harness's server, skip when `dotnet` is missing (as `browser/blazor-server.mjs` does). This is
  new infrastructure: no existing test runs a Blazor WebAssembly app.

Assertions, per target:

- zero errors (`p.errors`: exceptions, `console.error`, failed resources) at 1280px and 390px;
- identity applied: radius and shadow read as `identity.css` sets them; controls 32px at 1280px,
  44px at 390px;
- layout tier at 1280, 1000, 800 and 390px matches §6;
- row click opens the detail; on a phone Escape closes the drawer and focus returns to the row;
- journal form: unbalanced lines block saving with the difference message; balanced lines save a
  draft, the toast names it, the row is selected, and the balance does **not** move;
- posting confirms, then the status reads "Posted" and the balance moves;
- reversing requires a reason, adds the `-R` row, marks the original Reversed, and the closing
  balance returns to its value before the original was posted;
- a status chip hides the running balance column while opening and closing balances stay the same;
- empty (January 2027) and error (`?demo=error`) states render, and "Coba lagi" recovers;
- **parity:** the text of the same cells is identical across the four targets. This is where the
  amount format of §5.1 is tested: `-1250000` renders `(1.250.000)`, `1250000` renders
  `1.250.000` and `0` renders `0` in every stack. The vanilla function lives in the page's inline
  script, so the browser test is the one place all four can be checked against each other.

Vanilla only: the demo bar's identity switch toggles both the stylesheet and the attributes.

Every assertion is seen red once with a deliberate mutation before it counts.

### 10.3 CI (`.github/workflows/ci.yml`)

Next to the faktur lines: `npm ci`, `typecheck` and `build` for `vue-ledger` and `react-ledger`;
`dotnet build examples/blazor-ledger -warnaserror`. The browser job runs `browser/ledger.mjs` with
the others.

## 11. Docs

All prose goes through `/humanizer:humanizer`.

- USAGE.md §0: after the brief template, a pointer to `presets/ledger/` as the worked example.
- `docs/agent-onboarding.md`: the identity step points at the preset.
- `README.md` and `README.id.md`: one line under the identity section.
- `docs/index.html`: a link to the preset page on the live site.
- NEXT-UP.md: the B2 row records ledger done, `inbox`, `thread`, `field` waiting.
- CHANGELOG.md and HANDOFF.md for 4.8.0.

## 12. Release

- Version **4.8.0**. Before the tag: the full `node --test` gate, both typechecks,
  `npm pack --dry-run --ignore-scripts` (four more files), and `test:browser` green locally under
  headful Chrome.
- The tag only with the owner's go-ahead, through `git push origin main --follow-tags`.
- After publish: npm↔git byte parity, and `presets/ledger/` on Pages loaded in headful Chrome at
  desktop and phone widths with zero errors.

## 13. Build order

Vanilla first, since it is the reference every other stack is compared with. Then Vue, React,
Blazor, each passing the §10.2 scenario before the next starts.

## 14. Not in this spec

- The other three presets (`inbox`, `thread`, `field`). Their format follows this one.
- Print (the kit has no print stylesheet; a "Cetak" button would be a dead action).
- CSV export, a `#JV-…` deep link, undo. Added when an app asks.
- A language switch and English copy.
- Any change to kit tokens, components or enhancers. If building the preset exposes a kit gap, it
  is recorded in NEXT-UP.md, not patched inside the preset.
