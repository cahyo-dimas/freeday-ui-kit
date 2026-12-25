# ledger

A general ledger screen: the register of one account for one month, with the open journal's detail beside
it. An accountant at a small or mid-size company uses it to review the month's journals for one account and
post them. It is archetype 2, master-detail (USAGE.md §7b). The format every preset follows is in
[`../README.md`](../README.md).

The identity shows how far an app can take the kit's look: violet on slate, one self-hosted font (Plus
Jakarta Sans) for headings, text and amounts, a softer radius, short shadows, and Lucide icons in the
navigation, the primary action, the summary and the states. The summary is the one loud element: it reads as
the ledger equation, Saldo awal + Total debit − Total kredit = Saldo akhir, each item with its icon in its own
tone and the result on a violet surface. Violet was chosen because no status on this screen uses it: green
already means posted. Negative amounts read in parentheses, right-aligned, and every posted row carries a
running balance. The density is compact on a desk and switches to touch (44px targets) on a phone, where
journals get reviewed and approved. `DESIGN.md` gives the reason for each choice.

## What the screen does

- The register: the rows of one account and one period, with date and number frozen when the table
  scrolls sideways, as it does at 1280px beside the detail pane. Above it, the summary as an equation: opening
  balance plus total debit minus total credit equals closing balance, four across from 960px and two by two
  below, with the figures of each row on one line however the labels wrap. Only posted journals move a balance.
- Filters: period (a month picker), account (a choose-from-list), search, and status chips. While a
  search or a chip narrows the rows, the running balance column is hidden and the two middle totals count
  the visible posted rows.
- The detail: number and status, the audit lines, the journal lines with their totals, the reversal link
  when there is one, and the actions its status allows: a draft can be edited, posted or deleted; a posted
  journal can be reversed or copied as new; a reversal can be copied and links to its original; a reversed
  journal links to its reversal.
- The journal form: new, edit and copy share one form. It checks the date's period, the description, and
  that debit and credit balance before it saves. Posting and deleting confirm first, reversing asks for a
  date and a reason, and every change ends in a toast that names the journal.
- The states: loading, an empty month (Januari 2027), no match, and a load error with "Coba lagi".

| Width | Layout |
|---|---|
| 1280px and up | sidebar, register table, the detail in a pane beside it |
| 960 to 1279px | sidebar and register table; the detail opens in a drawer |
| 721 to 959px | sidebar, the register as a list, the detail in a drawer |
| up to 720px | bottom nav, the register as a list, the detail in a drawer, "Jurnal baru" in the action bar, touch density |

## Opening it

| Stack | How | Then open |
|---|---|---|
| Vanilla | open `presets/ledger/index.html` straight from disk (in the repo or in `node_modules/@cahyo-dimas/freeday/`), or serve the repo root | `presets/ledger/` |
| Vue | `cd examples/vue-presets && npm install && npm run dev` | `/ledger.html` on the URL Vite prints |
| React | `cd examples/react-presets && npm install && npm run dev` | `/ledger.html` on the URL Vite prints |
| Blazor | `cd examples/blazor-presets && dotnet run` (.NET 10 SDK; see its `README.md`) | `/ledger.html` on the URL it prints |

## The demo bar

The vanilla page shows a bar above the screen, from `../demo-bar.js`. It has three groups:

- **Identitas** (Aktif, Mati). Mati reloads with `?identity=off`: the page loses `identity.css` and gets the
  kit's default axes (`azure`, `slate`, `comfortable`), so you can see what the identity adds.
- **Tema** (Ikuti sistem, Terang, Gelap). Switches in place, with no reload. The choice is kept in
  `?theme=`, so the other groups' reloads keep it.
- **Keadaan** (Ideal, Kosong, Lambat, Galat). Each reloads with `?demo=` set to `empty`, `slow` or `error`,
  so the page's real load and render path draws the state. Galat fails only the first load, and "Coba lagi"
  recovers. "No match" is not in the bar; type a search to reach it.

The parameters combine, and the pressed chip in each group shows what is active. The Vue, React and Blazor
examples have no demo bar.

## The font, the icons and the screen's own rules

The preset carries three things beyond the kit and `identity.css`, and each stack keeps its own copy:

| What | Vanilla | Vue, React | Blazor |
|---|---|---|---|
| The font | `fonts.css`, `fonts/plus-jakarta-sans.woff2`, `fonts/OFL.txt` | the same three in `src/ledger/` | the same three in `wwwroot/ledger/` |
| The icons | the `<svg hidden>` sprite at the end of `<body>`, used as `<svg><use href="#icon-…"></svg>` | `icons.ts` (the same file in both apps) and `LedgerIcon` | `Pages/Ledger/LedgerIcons.cs`, `LedgerIcons.Svg(LedgerIcon.…)` |
| The screen's rules | the `<style data-screen>` block in `<head>` | `src/ledger/screen.css` | `wwwroot/ledger/screen.css` |

Load `fonts.css` before `identity.css`, and the screen's rules after it. `test/presets.test.mjs` keeps the copies
identical to the preset's.

**To use another font,** put its file and licence in `fonts/`, point the `@font-face` in `fonts.css` at it with
its family name, and write that family first in the three `--font-*` tokens of `identity.css`. Pick a font with
tabular figures (`tnum`), or amounts stop lining up in their columns. Serve it from your own app; the preset
makes no request to another origin, and neither should the copy.

**To use other icons,** replace the path data and keep the names: the sprite's `<symbol>`s in vanilla, the
entries of `ICONS` in `icons.ts`, the `Paths` of `LedgerIcons.cs`. Keep each icon set's licence notice in the
one comment at the top of its module. An icon always sits beside text that says the same thing, so every one is
`aria-hidden`.

## Adopting it

Follow the steps for your stack in [`../README.md`](../README.md#adopting-one). For this preset, the file
you replace with your API is the data module, and only that file:

| Stack | Data module | What the screen calls |
|---|---|---|
| Vanilla | `data.js` (the global `LedgerData`) | `loadRegister(period, account, signal)`, `findJournal(number, signal)`, `saveJournal(input)`, `postJournal(number)`, `deleteJournal(number)`, `reverseJournal(number, date, reason)`, and the constants `ACCOUNTS`, `PERIODS`, `TODAY`, `COMPANY`, `DEFAULT_PERIOD`, `DEFAULT_ACCOUNT` |
| Vue, React | `src/ledger/data.ts` | the same names, typed |
| Blazor | `Pages/Ledger/LedgerData.cs` | `LoadRegisterAsync`, `FindJournalAsync`, `SaveJournalAsync`, `PostJournalAsync`, `DeleteJournalAsync`, `ReverseJournalAsync`, and the static `Accounts`, `Periods`, `AccountOf`, `PeriodOf`, `Today`, `Company`, `DefaultPeriod`, `DefaultAccount`. The page builds it with its own address (`new LedgerData(new Uri(Nav.Uri))`), which is where it reads `?demo=` |

The sample data, the fixed "today" (`2026-12-23`) and the `?demo=` handling all go with it. The rules stay:
balances, totals, the amount and date formats and the journal checks are in the page's `LedgerRules`
script, in `src/ledger/ledger.ts`, and in `Pages/Ledger/LedgerRules.cs`.

The vanilla page's one demo line, marked `// demo: delete when copying`, sits in the density switch in
`<head>`.

On Blazor, choose a failure policy when you replace `LedgerData.cs`. The example shows a danger toast and
then rethrows, which suits WebAssembly. On Blazor Server an unhandled exception in an event handler ends the
circuit.

### Which wrapper draws which region

| Region | Vanilla | Vue, React, Blazor |
|---|---|---|
| Shell, sidebar, bottom nav | `.fdy-app`, `.fdy-bottomnav` | `FdyAppShell`, the bar passed through its bottom nav region |
| Register | `.fdy-datatable` without `data-fdy-table`, rendered by the page | `FdyTable` with `rowActivatable`, `currentKey`, the pager off, and `nowrap` and `freeze` on Tanggal and No. |
| Filters | `.fdy-filterbar`, a month datepicker, `data-fdy-cfl`, `data-fdy-chips` | `FdyMonthpicker`, `FdyCfl`, chip markup |
| Summary | `.fdy-stats` as a `<dl>`, `.fdy-icon-chip--lg` with `--tone-N`, the screen's own rules | the same markup, the same rules |
| Row menu | `.fdy-menu` | `FdyMenu` |
| Detail drawer | `.fdy-drawer` | `FdyDrawer` |
| Journal and reversal forms | `.fdy-modal` | `FdyModal` |
| Confirm, toast | `Freeday.confirm`, `Freeday.toast` | Vue and React call the same globals (`window.Freeday`, from `src/ledger/feedback.ts`); Blazor calls `Freeday.confirm` through JS interop, because the bridge has no confirm, and toasts through `FreedayBlazor.toast` |

Blazor's copy differs in two places. Its host page carries `<base href="/">`, so each hash
link holds the page's own address before the hash and handles its click itself. And the register rows belong
to `FdyTable`, so focus and scroll moves that need a row go through `wwwroot/ledger/focus.js`.
