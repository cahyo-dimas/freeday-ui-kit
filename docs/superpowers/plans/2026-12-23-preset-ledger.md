# Identity preset `ledger` (4.8.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the first identity preset, `ledger`: an identity file and a filled brief that an app copies (never
imports), one working master-detail accounting screen in vanilla, Vue, React and Blazor, the two additive kit
changes that screen needs, and the shared format (example apps, demo bar, tests, CI) that `inbox`, `thread` and
`field` will reuse unchanged.

**Architecture:** `presets/ledger/` holds the vanilla reference page, its data module and its identity. Three
example apps (`examples/vue-presets`, `examples/react-presets`, `examples/blazor-presets`) host one page per
preset (`ledger.html`), each with its own copy of the identity and its own data module. One browser scenario
(`browser/preset-ledger.mjs`) drives the same DOM contract (spec §9.3) on all five targets (vanilla over HTTP,
vanilla over `file://`, Vue, React, Blazor) and compares their text cell by cell; `test/presets.test.mjs` loops
over `presets/*` so the next preset is checked the moment its folder exists.

**Tech Stack:** CSS tokens, plain JS enhancers, Vue 3 (`<script setup lang="ts">`), React 19 TSX, Blazor
WebAssembly (.NET 10 app over the .NET 8 RCL), Vite 6 multi-page, bUnit/xUnit, real Chrome over CDP
(`browser/harness.mjs`), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-23-preset-ledger-design.md`. Read it before starting a task. `§n` below
means a section of that spec.

## Global Constraints

- **Shell PATH.** This machine's shell lacks node, npm and a working `rtk` wrapper. Start every command with
  `export PATH="/Users/cahyo.d.kurnianto/.nvm/versions/node/v22.19.0/bin:/usr/local/bin:/usr/local/share/dotnet:/Users/cahyo.d.kurnianto/.dotnet/tools:$PATH";`
  and call `/usr/bin/git`, `/bin/ls`, `/bin/cat`, `/usr/bin/grep`, `/usr/bin/sed` by absolute path. Bare `git`,
  `cat` and `ls` fail with "command not found: rtk".
- **dist is committed.** After any change under `src/` (CSS or `freeday-*.js`), run `node tokens/build.mjs` and
  commit `dist/` with it. Browser fixtures and preset pages load `dist/`.
- **Red first.** Every new guard is seen failing before it counts: run it before the code it guards exists, or
  under a named mutation that you revert. Paste the red output into your report.
- **Real input.** Interaction tests use CDP gestures from the harness (`clickCenter`, `pressKey`, `pressEnter`,
  `insertText`, `setViewport`). Never `.click()` or `dispatchEvent` for the behaviour under test. Using `evalJS`
  to *read* state, to `select()` an input's text before typing over it, or to mark an element so `clickCenter`
  can aim at it, is fine.
- **Tokens.** Component CSS touches only Tier 2/3 tokens, no raw hex or px (the `2px` bar copies `list.css`'s
  existing current-row rule). `identity.css` is the one file with literal values, and only as values of the owned
  tokens (USAGE.md §0). Preset pages and example apps carry no `style=` with a raw hex or px value: layout uses kit
  classes and `var(--space-*)`.
- **Code style.** English comments. Strict typing everywhere (TS `strict`, C# `Nullable enable`). No default
  parameter values in new functions. No flag parameters that switch behaviour. Pure functions; never mutate an
  input. Throw explicitly with the inputs in the message; never swallow an error; no fallback values.
- **Copy.** All UI copy is Indonesian with `lang="id"`, exactly as in the strings table below. No em dash or en
  dash in new prose, UI copy or commit messages. Task 11 runs `/humanizer:humanizer` over the branch's prose.
- **Names.** Fictional only: "PT Contoh Sejahtera", "Rina", "Budi". No client, project or company name, and no
  email address, in any file.
- **No external request.** No `href`/`src` starting with `http:`, `https:` or `//` in a preset page or host page.
  No font is loaded anywhere.
- **Never** commit anything under `improvement-notes/`; never bypass or edit the pre-commit hook.
- **Commits.** Write the message to a file in the scratchpad and commit with `-F`. End it with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Check with `/usr/bin/git log -1 --format=%B`.
- **No release.** No `npm publish`, no tag, no version bump. 4.8.0 is a separate step that needs the owner.

### UI strings (verbatim, every stack)

| Where | Text |
|---|---|
| Topbar title (`<h1>`) | `Buku besar` |
| Sidebar brand | `Pembukuan` (the product; the company is the chip) |
| Navigation toggle `aria-label` | `Navigasi` |
| Company chip | `PT Contoh Sejahtera` |
| Primary action | `Jurnal baru` (`#new-journal` in the page header, `#new-journal-mobile` in the action bar) |
| Navigation (sidebar and bottom nav) | `Buku besar` · `Akun` · `Laporan` · `Periode` |
| A destination outside the example | title `Halaman ini bukan bagian dari contoh`, text `Contoh ini hanya memuat Buku besar.`, button `Kembali ke Buku besar` |
| Filter labels | `Periode` · `Akun` · `Cari` · `Status` |
| Search placeholder | `Cari nomor atau keterangan` |
| Status chips and status labels | `Draf` · `Diposting` · `Dibalik` |
| Table headers | `Tanggal` · `No.` · `Keterangan` · `Debit (Rp)` · `Kredit (Rp)` · `Saldo (Rp)` · `Status` · last column empty, its row button labelled `Aksi untuk {no}` |
| Summary labels | `Saldo awal` · `Total debit` · `Total kredit` · `Saldo akhir`; while a filter is active the middle two read `Total debit (terlihat)` · `Total kredit (terlihat)` |
| Filter note | `Saldo berjalan disembunyikan selama filter aktif` |
| Loading | `Memuat transaksi…` |
| Empty period | title `Belum ada transaksi di {period label}` (for example `Belum ada transaksi di Januari 2027`), button `Jurnal baru` |
| No match | title `Tidak ada transaksi yang cocok`, button `Hapus filter` |
| Load error | title `Transaksi gagal dimuat`, text `Periksa koneksi, lalu coba lagi.`, button `Coba lagi` |
| Detail, nothing selected | `Pilih transaksi untuk melihat jurnalnya` |
| Detail audit | `Dibuat oleh {by}, {dd/MM/yyyy HH:mm}`; when posted also `Diposting {dd/MM/yyyy HH:mm}` |
| Detail reversal link | on the original `Dibalik oleh {no}-R`; on the reversal `Membalik {no}`; reason line `Alasan: {reason}` |
| Detail line totals | `Total debit` · `Total kredit` |
| Actions | `Edit` · `Posting` · `Hapus` · `Balik jurnal` · `Salin sebagai baru` · `Buka jurnal pembalik` (on the original) · `Buka jurnal asal` (on the reversal) |
| Journal form titles | `Jurnal baru` (new and copy) · `Edit {no}` |
| Journal form fields | `Tanggal` · `Keterangan` · per line `Akun` · `Debit` · `Kredit` · `Catatan` · `Hapus baris` · `Tambah baris` |
| Journal form totals | `Total debit` · `Total kredit` · `Selisih` |
| Journal form buttons | `Batal` · `Simpan sebagai draft` · `Simpan & posting` |
| Difference message (`#jf-diff`) | `Selisih Rp {n}, debit dan kredit harus sama` |
| Line messages | `Isi debit atau kredit, salah satu saja` · `Pilih akun` · `Jurnal butuh minimal dua baris` · `Nominal hanya angka` |
| Required messages | `Keterangan wajib diisi` · `Alasan wajib diisi` |
| Date message | `Tanggal harus di periode yang masih terbuka` |
| Discard confirm | title `Buang perubahan?`, accept `Buang`, reject `Lanjut mengedit` |
| Post confirm | title `Posting {no}?`, details `Rp {total} di {k} akun` and `Setelah diposting, jurnal tidak bisa diedit, hanya dibalik`, accept `Posting {no}`, reject `Batal` |
| Delete confirm | title `Hapus {no}?`, details `{n} baris jurnal ikut terhapus`, accept `Hapus {no}`, reject `Batal`, `tone: 'danger'` |
| Reverse modal | title `Balik {no}`, fields `Tanggal pembalikan` · `Alasan`, buttons `Batal` · `Balik jurnal` (`#rv-save`) |
| Toasts | `{no} disimpan sebagai draft` · `{no} diposting` · `{no} dihapus` · `{no} dibalik dengan {no}-R` |

`{total}` is the journal's Σ debit formatted by `formatAmount`; `{k}` is the number of distinct accounts on it.

### Figures the scenario asserts (spec §4 and §5, computed from the dataset in Task 5)

| Register | Opening | Total debit | Total kredit | Closing |
|---|---|---|---|---|
| Kas, Desember 2026, fresh load | `8.500.000` | `21.300.000` | `18.950.000` | `10.850.000` |
| Kas, Desember 2026, chip `Diposting` only | `8.500.000` | `18.400.000` | `18.950.000` | `10.850.000` |
| Bank, Desember 2026 | `12.000.000` | `5.000.000` | `17.500.000` | `(500.000)` |
| Kas, Januari 2027 | `10.850.000` | `0` | `0` | `10.850.000` |

Kas December has 12 rows. Every action test starts from a fresh page, so each figure below is measured from
the fresh load, never after another test's change:

| Action (Task 6 test) | Row asserted | Kas closing |
|---|---|---|
| New draft `JV-2026-0016`, Kas debit 550.000 | `JV-2026-0016` saldo `—` | `10.850.000` (a draft does not move it) |
| `Salin sebagai baru` from `JV-2026-0015`, then `Simpan & posting` | `JV-2026-0016` saldo `10.550.000` | `10.550.000` |
| Post `JV-2026-0013` | `JV-2026-0013` saldo `12.950.000`, `JV-2026-0015` saldo `12.650.000` | `12.650.000` |
| Delete `JV-2026-0014` | 11 rows | `10.850.000` |
| Reverse `JV-2026-0015` | `JV-2026-0015-R` saldo `11.150.000` | `11.150.000` |

## File map

| Path | Created in | Responsibility |
|---|---|---|
| `src/components/table.css` (modify) | Task 1 | Paint `aria-current` on a table row |
| `adapters/{vue,react}/components/FdyTable.*`, `adapters/blazor/FdyTable.razor(.cs)` (modify) | Task 1 | `currentKey` / `CurrentKey` |
| `adapters/{vue,react}/components/FdyAppShell.*`, `adapters/blazor/FdyAppShell.razor(.cs)` (modify) | Task 2 | Optional bottom nav region |
| `presets/ledger/identity.css`, `presets/ledger/DESIGN.md` | Task 3 | The identity and its brief |
| `test/presets.test.mjs` | Tasks 3, 4, 7, 11 | Node checks over every `presets/*` |
| `examples/{vue,react,blazor}-presets/` | Task 4 (scaffold), Tasks 8 to 10 (screens) | One app per stack, one host page per preset |
| `browser/preset-targets.mjs` | Task 4 | Builds the apps, serves the five targets |
| `browser/preset-ledger.mjs` | Tasks 4 to 7, extended in 8 to 10 | The ledger scenario |
| `presets/ledger/data.js` | Task 5 | Vanilla data module: sample data, loader, mutations |
| `presets/ledger/index.html` | Task 4 (stub), Tasks 5 to 6 (screen) | The vanilla reference screen |
| `presets/demo-bar.js` | Task 7 | Demo chrome shared by every preset page |
| `presets/README.md`, `presets/ledger/README.md` | Task 11 | The format and the adoption guide |

---

### Task 1: Current row in a table (`aria-current`, `currentKey`)

Spec §2.3 item 1. Additive: a table that sets nothing renders exactly what it renders today.

**Files:**
- Modify: `src/components/table.css:65-66` (after the selected-row rule)
- Modify: `adapters/vue/components/FdyTable.vue` (props block near line 82, row `<tr>` near line 456)
- Modify: `adapters/react/components/FdyTable.tsx` (props interface near line 102, row `<tr>` near line 480)
- Modify: `adapters/blazor/FdyTable.razor.cs` (parameters near line 80, helper near line 491), `adapters/blazor/FdyTable.razor` (row `<tr>` near line 100)
- Create: `browser/fixtures/vanilla-table-current.html`, `browser/fixtures/vue-table-current.html`, `browser/fixtures/react-table-current.html`
- Create: `browser/entries/vue-table-current.js`, `browser/entries/react-table-current.tsx`
- Create: `browser/table-current.mjs`
- Create: `test/blazor/FdyTableCurrentTests.cs`
- Modify: `browser/harness.mjs` (`buildEntries` entry list, after `react-timeline.tsx`), `package.json` (`test:browser`), `COMPONENTS.md`

**Interfaces:**
- Produces: Vue/React prop `currentKey?: string | number`; Blazor `[Parameter] public object? CurrentKey`. The row
  whose `rowKey` equals it renders `aria-current="true"`; every other row has no `aria-current` attribute. Used by
  Tasks 8 to 10.

- [ ] **Step 1: Write the vanilla fixture**

`browser/fixtures/vanilla-table-current.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday: current table row</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
</head>
<body>
  <span id="soft" style="background:var(--color-primary-soft)"></span>
  <span id="strong" style="color:var(--color-primary-strong)"></span>
  <div class="fdy-datatable">
    <table class="fdy-table">
      <thead><tr><th>No.</th><th>Keterangan</th></tr></thead>
      <tbody>
        <tr id="first" class="fdy-table__row--activatable" tabindex="0"><td>JV-1</td><td>Plain</td></tr>
        <tr id="current" class="fdy-table__row--activatable" tabindex="0" aria-current="true"><td>JV-2</td><td>Current</td></tr>
        <tr id="off" class="fdy-table__row--activatable" tabindex="0" aria-current="false"><td>JV-3</td><td>False</td></tr>
        <tr id="empty" class="fdy-table__row--activatable" tabindex="0" aria-current=""><td>JV-4</td><td>Empty</td></tr>
      </tbody>
    </table>
  </div>
  <div id="away" style="height:40px">away</div>
</body>
</html>
```

- [ ] **Step 2: Write the Vue and React fixtures and entries**

`browser/fixtures/vue-table-current.html` (and `react-table-current.html`, identical except the title and the
script name `react-table-current.js`):

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: vue FdyTable currentKey</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<span id="soft" style="background:var(--color-primary-soft)"></span>
<div id="app"></div>
<script src="../.build/vue-table-current.js"></script>
```

`browser/entries/vue-table-current.js`:

```js
// The real FdyTable.vue with `currentKey`. window.setCurrent(key) changes it, so the spec can watch the
// attribute move to another row and leave the first one.
import { createApp, h, ref } from 'vue';
import FdyTable from '../../adapters/vue/components/FdyTable.vue';

const COLUMNS = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }];
const ROWS = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }, { code: 'C-3', name: 'Row 3' }];
const current = ref('C-2');
window.setCurrent = (key) => { current.value = key; };

createApp({
  render: () => h(FdyTable, {
    columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, rowActivatable: true,
    currentKey: current.value, ariaLabel: 'Current row table',
  }),
}).mount('#app');
```

`browser/entries/react-table-current.tsx`:

```tsx
// React twin of vue-table-current.js.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyTable } from '../../adapters/react/components/FdyTable';
import type { FdyTableColumn } from '../../adapters/core/table-model';

type Row = { code: string; name: string };
const COLUMNS: FdyTableColumn<Row>[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }];
const ROWS: Row[] = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }, { code: 'C-3', name: 'Row 3' }];

declare global { interface Window { setCurrent: (key: string) => void } }

function App(): JSX.Element {
  const [current, setCurrent] = useState<string>('C-2');
  window.setCurrent = setCurrent;
  return <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} rowActivatable currentKey={current} ariaLabel="Current row table" />;
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
```

Append both entries to the `entryPoints` array of `buildEntries()` in `browser/harness.mjs`, after
`join(HERE, 'entries', 'react-timeline.tsx'),`:

```js
      join(HERE, 'entries', 'vue-table-current.js'),
      join(HERE, 'entries', 'react-table-current.tsx'),
```

- [ ] **Step 3: Write the browser spec**

`browser/table-current.mjs`:

```js
/* Browser regression spec: the current row of a table (4.8.0). Run via `npm run test:browser`.
 * The row whose detail is open beside the table carries aria-current, and the kit paints it the way it
 * paints the current list row: a primary-soft wash, and a 2px primary-strong bar drawn on the first cell
 * because a <tr> does not paint box-shadow in every engine. The typed tables render the attribute on
 * the row whose rowKey equals currentKey, and on no other row. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const css = (p, sel, prop) => p.evalJS(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}))['${prop}']`);
/* The background transition has to finish before a colour is read. */
const settle = () => new Promise((r) => setTimeout(r, 300));

test('vanilla: a row with aria-current gets the wash, and its first cell the bar', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    const strong = await css(p, '#strong', 'color');
    assert.equal(await css(p, '#current', 'backgroundColor'), soft, 'the current row is washed in --color-primary-soft');
    assert.equal(await css(p, '#current > td:first-child', 'boxShadow'), `${strong} 2px 0px 0px 0px inset`,
      'a 2px --color-primary-strong bar on the first cell, so the state is a shape as well as a colour');
    assert.equal(await css(p, '#current > td:last-child', 'boxShadow'), 'none', 'only the first cell draws the bar');
  });
});

test('vanilla: the current row keeps its wash under the pointer', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    await p.hoverCenter('#current');
    await settle();
    assert.equal(await css(p, '#current', 'backgroundColor'), soft, 'hover must not repaint the current row');
  });
});

test('vanilla: aria-current="false", an empty value and a row without it stay plain', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    for (const id of ['first', 'off', 'empty']) {
      assert.notEqual(await css(p, `#${id}`, 'backgroundColor'), soft, `#${id} is not the current row`);
      assert.equal(await css(p, `#${id} > td:first-child`, 'boxShadow'), 'none', `#${id} carries no bar`);
    }
  });
});

for (const [stack, file] of [['Vue', 'vue-table-current.html'], ['React', 'react-table-current.html']]) {
  test(`${stack} FdyTable: currentKey marks one row, and moves when it changes`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.waitFor(`document.querySelectorAll('tbody tr').length === 3`);
      const marked = () => p.evalJS(`JSON.stringify([...document.querySelectorAll('tbody tr')].map((r) => r.getAttribute('aria-current')))`).then(JSON.parse);
      assert.deepEqual(await marked(), [null, 'true', null], 'only the row whose key equals currentKey carries the attribute');
      assert.equal(await css(p, 'tbody tr:nth-child(2)', 'backgroundColor'), await css(p, '#soft', 'backgroundColor'), 'and the kit paints it');
      await p.evalJS(`window.setCurrent('C-3')`);
      await p.waitFor(`document.querySelector('tbody tr:nth-child(3)').getAttribute('aria-current') === 'true'`);
      assert.deepEqual(await marked(), [null, null, 'true'], 'the old row lets go of the attribute');
    });
  });
}
```

Add `browser/table-current.mjs` to the `test:browser` script in `package.json`, after `browser/table-hover.mjs`.

- [ ] **Step 4: Write the bUnit test**

`test/blazor/FdyTableCurrentTests.cs`:

```csharp
using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>CurrentKey</c> marks the row whose detail is open beside the table (4.8.0): that row renders
/// <c>aria-current="true"</c>, and no other row carries the attribute at all.
/// </summary>
public class FdyTableCurrentTests : BunitContext
{
    private sealed record Row(int Id);

    private static readonly IReadOnlyList<FdyTableColumn<Row>> Columns = new[]
    {
        new FdyTableColumn<Row> { Key = "id", Label = "Id", Value = r => r.Id },
    };

    private static readonly Row[] Rows = { new(1), new(2), new(3) };

    public FdyTableCurrentTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    private static string?[] Marks(IRenderedComponent<FdyTable<Row>> cut) =>
        cut.FindAll("tbody tr").Select(r => r.GetAttribute("aria-current")).ToArray();

    [Fact]
    public void CurrentKey_marks_only_the_matching_row()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.CurrentKey, 2));

        Assert.Equal(new string?[] { null, "true", null }, Marks(cut));
    }

    [Fact]
    public void Changing_CurrentKey_moves_the_mark()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.CurrentKey, 2));

        cut.Render(p => p.Add(c => c.CurrentKey, 3));

        Assert.Equal(new string?[] { null, null, "true" }, Marks(cut));
    }

    [Fact]
    public void Without_CurrentKey_no_row_carries_the_attribute()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id));

        Assert.All(Marks(cut), m => Assert.Null(m));
    }
}
```

`cut.Render(p => …)` is bUnit 2.9's re-render, as `FdyAppShellTests.cs:97` uses it.

- [ ] **Step 5: Run every new test and see it fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node --test browser/table-current.mjs
npm run test:blazor -- --filter FdyTableCurrentTests
```

Expected: the three vanilla tests fail on the background or box-shadow assertion; the Vue and React tests fail on
`[null, null, null]` against `[null, 'true', null]`; bUnit does not compile (`CurrentKey` does not exist).

- [ ] **Step 6: Implement**

`src/components/table.css`, after line 66 (`.fdy-table tbody tr[aria-selected="true"],…`):

```css
/* The row whose detail is open beside the table (master-detail, USAGE.md §7b) gets the paint of the
   current list row: the wash, and a 2px bar that makes the state a shape as well as a colour. The bar
   sits on the first cell because a <tr> does not paint box-shadow in every engine. */
.fdy-table tbody tr[aria-current]:not([aria-current="false"]):not([aria-current=""]),
.fdy-table tbody tr[aria-current]:not([aria-current="false"]):not([aria-current=""]):hover{background:var(--color-primary-soft);}
.fdy-table tbody tr[aria-current]:not([aria-current="false"]):not([aria-current=""]) > :first-child{box-shadow:inset 2px 0 0 var(--color-primary-strong);}
```

If the hover test still fails because `.fdy-table__row--activatable:hover` wins on specificity, raise this
selector's specificity the way the selected-row rule does it in the same file; do not add `!important`.

`adapters/vue/components/FdyTable.vue`, in the props block after `rowActivatable?: boolean;`:

```ts
  /** The row whose detail is open beside the table (master-detail): the row whose `rowKey` equals this
   *  renders `aria-current="true"`, and the kit paints it. Omit for none. */
  currentKey?: string | number;
```

and on the body `<tr>` (next to `:aria-selected`):

```vue
                :aria-current="currentKey !== undefined && rowKey(row) === currentKey ? 'true' : undefined"
```

`adapters/react/components/FdyTable.tsx`, in `FdyTableProps` after `rowActivatable?: boolean;`:

```ts
  /** The row whose detail is open beside the table (master-detail): the row whose `rowKey` equals this
   *  renders `aria-current="true"`, and the kit paints it. Omit for none. */
  currentKey?: string | number;
```

and on the body `<tr>` (next to `aria-selected`):

```tsx
                    aria-current={props.currentKey !== undefined && props.rowKey(row) === props.currentKey ? 'true' : undefined}
```

`adapters/blazor/FdyTable.razor.cs`, after `RowActivate`:

```csharp
    /// <summary>The row whose detail is open beside the table (master-detail): the row whose
    /// <see cref="RowKey"/> equals this renders <c>aria-current="true"</c>, and the kit paints it.
    /// Null for none.</summary>
    [Parameter] public object? CurrentKey { get; set; }
```

next to `SelectedAttr`:

```csharp
    private string? CurrentAttr(TRow row) => CurrentKey is not null && Equals(RowKey(row), CurrentKey) ? "true" : null;
```

and `adapters/blazor/FdyTable.razor`, on the body `<tr>` after `aria-selected="@SelectedAttr(r)"`:

```razor
                            aria-current="@CurrentAttr(r)"
```

Then `node tokens/build.mjs`.

- [ ] **Step 7: Run the tests and see them pass**

```bash
node --test browser/table-current.mjs browser/table-hover.mjs browser/list-current.mjs
npm run test:blazor
npm run typecheck:react && npm run typecheck:vue
node --test
```

Expected: all pass. `table-hover.mjs` and `list-current.mjs` prove nothing nearby moved.

- [ ] **Step 8: Document it in COMPONENTS.md**

In the FdyTable props table (the one with the `hoverAll?` row), add after the `rowActivatable?` row:

```markdown
| `currentKey?` | `string \| number` | The row whose detail is open beside the table, in a master-detail screen (USAGE.md §7b): the row whose `rowKey` equals it renders `aria-current="true"`, and no other row carries the attribute. The kit paints it the way it paints the current list row, a primary-soft wash and a bar on the first cell. Use `aria-current`, not selection: `aria-selected` is the checkbox column's. Blazor `CurrentKey` (`object?`). |
```

In the Data table section, where the prose says "A selected row keeps its selected colour either way", add:

```markdown
A row with `aria-current="true"` (any value but `false` and empty) is the **current** row: the one whose detail
is open beside the table. It gets the current list row's paint, the primary-soft wash and a 2px bar, here on the
row's first cell, and keeps it under the pointer.
```

- [ ] **Step 9: Commit**

```bash
/usr/bin/git add src/components/table.css dist adapters/vue/components/FdyTable.vue adapters/react/components/FdyTable.tsx adapters/blazor/FdyTable.razor adapters/blazor/FdyTable.razor.cs browser/table-current.mjs browser/fixtures/*-table-current.html browser/entries/*-table-current.* browser/harness.mjs test/blazor/FdyTableCurrentTests.cs package.json COMPONENTS.md
/usr/bin/git commit -F <scratchpad>/msg-task1.txt
```

Message: `feat(table): paint the current row and add currentKey in the three stacks` plus a body naming the
master-detail use and that nothing changes for a table that sets neither.

---

### Task 2: Optional bottom nav region in `FdyAppShell`

Spec §2.3 item 2. The owner's rule: the region is a choice, not a default. With no content the shell renders
exactly what it renders today, with no class and no element added.

**Files:**
- Modify: `adapters/vue/components/FdyAppShell.vue` (template root near line 249, after the backdrop near line 290)
- Modify: `adapters/react/components/FdyAppShell.tsx` (props near line 54, `shellClass` near line 246, after the backdrop near line 316)
- Modify: `adapters/blazor/FdyAppShell.razor.cs` (parameters near line 34, `ShellClass` near line 98), `adapters/blazor/FdyAppShell.razor` (after the backdrop, line 69)
- Modify: `browser/entries/vue-shell-regions.js`, `browser/entries/react-shell-regions.tsx`, `browser/shell-regions-wrappers.mjs`
- Modify: `test/blazor/FdyAppShellTests.cs`, `COMPONENTS.md`

**Interfaces:**
- Produces: Vue slot `bottomnav`; React prop `bottomnav?: ReactNode`; Blazor `[Parameter] public RenderFragment?
  BottomNavContent`. Content renders as the root's last child; the root gains `fdy-app--has-bottomnav` only then.
  Used by Tasks 8 to 10.

- [ ] **Step 1: Teach the shell-region entries a bottom nav**

In `browser/entries/vue-shell-regions.js`, extend the header comment with `?bottomnav adds a bottom nav,
?emptybottomnav gives that slot only what v-if="false" compiles to`, and add to the slot object passed to
`FdyAppShell`, next to the banner lines:

```js
      ...(q.has('emptybottomnav') ? { bottomnav: nothing } : {}),
      ...(q.has('bottomnav')
        ? { bottomnav: () => h('nav', { class: 'fdy-bottomnav', 'aria-label': 'Main', id: 'bottom-nav' }, [
            h('a', { class: 'fdy-bottomnav__item', href: '#one', 'aria-current': 'page' }, [h('span', { class: 'fdy-bottomnav__label' }, 'One')]),
            h('a', { class: 'fdy-bottomnav__item', href: '#two' }, [h('span', { class: 'fdy-bottomnav__label' }, 'Two')]),
          ]) }
        : {}),
```

In `browser/entries/react-shell-regions.tsx`, add to the `<FdyAppShell>` props, next to `banner=`:

```tsx
      bottomnav={q.has('emptybottomnav') ? [] : q.has('bottomnav') ? (
        <nav className="fdy-bottomnav" aria-label="Main" id="bottom-nav">
          <a className="fdy-bottomnav__item" href="#one" aria-current="page"><span className="fdy-bottomnav__label">One</span></a>
          <a className="fdy-bottomnav__item" href="#two"><span className="fdy-bottomnav__label">Two</span></a>
        </nav>
      ) : undefined}
```

- [ ] **Step 2: Write the browser tests**

Append inside the `for (const [stack, file] of …)` loop of `browser/shell-regions-wrappers.mjs`:

```js
  test(`${stack}: a bottom nav renders last, marks the root, and main keeps room for it`, { skip }, async () => {
    await withPage(fixture(file) + '?bottomnav', async (p) => {
      await start(p, NARROW);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--has-bottomnav')`), true,
        'the root reserves room only through this class');
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').lastElementChild.id`), 'bottom-nav',
        'the bar is the shell root\'s last child');
      const bar = await json(p, `(() => { const r = document.getElementById('bottom-nav').getBoundingClientRect(); return { bottom: r.bottom, height: r.height }; })()`);
      assert.equal(bar.bottom, NARROW[1], 'the bar sits on the bottom edge of a phone viewport');
      const pad = await p.evalJS(`parseFloat(getComputedStyle(document.querySelector('.fdy-app__main')).paddingBottom)`);
      assert.ok(pad >= bar.height, `main pads ${pad}px under content, less than the ${bar.height}px bar`);
    });
  });

  test(`${stack}: no bottom nav, or one that renders nothing, adds no class and no element`, { skip }, async () => {
    for (const query of ['', '?emptybottomnav']) {
      await withPage(fixture(file) + query, async (p) => {
        await start(p, NARROW);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--has-bottomnav')`), false, `class with "${query}"`);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-bottomnav') === null`), true, `element with "${query}"`);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').lastElementChild.className`), 'fdy-app__backdrop',
          `the backdrop stays the last child with "${query}"`);
      });
    }
  });
```

- [ ] **Step 3: Write the bUnit tests**

Append to `test/blazor/FdyAppShellTests.cs`:

```csharp
    [Fact]
    public void BottomNavContent_renders_last_and_marks_the_root()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.BottomNavContent, (RenderFragment)(b => b.AddMarkupContent(0, "<nav class=\"fdy-bottomnav\" id=\"bottom-nav\"></nav>"))));

        var root = cut.Find(".fdy-app");
        Assert.Contains("fdy-app--has-bottomnav", root.ClassList);
        Assert.Equal("bottom-nav", root.LastElementChild!.Id);
    }

    [Fact]
    public void Without_BottomNavContent_the_root_is_unchanged()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>();

        var root = cut.Find(".fdy-app");
        Assert.DoesNotContain("fdy-app--has-bottomnav", root.ClassList);
        Assert.Contains("fdy-app__backdrop", root.LastElementChild!.ClassList);
        Assert.Empty(cut.FindAll(".fdy-bottomnav"));
    }
```

- [ ] **Step 4: Run and see them fail**

```bash
node --test browser/shell-regions-wrappers.mjs
npm run test:blazor -- --filter FdyAppShellTests
```

Expected: the bottom nav test fails on the class (Vue ignores an unknown slot, React an unknown prop); the
"nothing" test passes already and is mutation-checked in Step 6; bUnit does not compile.

- [ ] **Step 5: Implement**

`adapters/vue/components/FdyAppShell.vue`: the root keeps `shellClass` and gains the bottom nav class in the
template, because a computed does not track slots:

```vue
  <div ref="root" :class="[shellClass, slotShows(slots.bottomnav) ? 'fdy-app--has-bottomnav' : '']" @click="onRootClick">
```

and after `<div class="fdy-app__backdrop" @click="onBackdrop" />`:

```vue
    <!-- Optional: a phone navigation the app may use or not. Last child, position:fixed in the kit's CSS. -->
    <slot v-if="slotShows(slots.bottomnav)" name="bottomnav" />
```

The component reads slots through `useSlots()` (line 73), so no slot declaration changes.

`adapters/react/components/FdyAppShell.tsx`, in the props interface after `banner?`:

```ts
  /** An optional phone navigation (`<nav class="fdy-bottomnav">`), rendered as the root's last child; the root
   *  then gains `fdy-app--has-bottomnav`, which reserves room under the content. Omit it for another phone
   *  navigation. */
  bottomnav?: ReactNode;
```

replace the `shellClass` lines with:

```ts
  const bottomClass: string = hasContent(props.bottomnav) ? ' fdy-app--has-bottomnav' : '';
  const shellClass: string = overlay
    ? `fdy-app${modeClass}${barClass}${bottomClass}${navVisible ? ' fdy-app--nav-open' : ''}`
    : `fdy-app${modeClass}${barClass}${bottomClass}${navVisible ? '' : ' fdy-app--nav-collapsed'}`;
```

and after the backdrop `<div … />`, before the root's closing `</div>`:

```tsx
      {hasContent(props.bottomnav) ? props.bottomnav : null}
```

`adapters/blazor/FdyAppShell.razor.cs`, after `BannerContent`:

```csharp
    /// <summary>An optional phone navigation (<c>&lt;nav class="fdy-bottomnav"&gt;</c>), rendered as the
    /// root's last child; the root then gains <c>fdy-app--has-bottomnav</c>, which reserves room under the
    /// content. Leave it null for another phone navigation.</summary>
    [Parameter] public RenderFragment? BottomNavContent { get; set; }
```

and `ShellClass`:

```csharp
    private string ShellClass =>
        "fdy-app"
        + (NavMode == FdyNavMode.Overlay ? " fdy-app--nav-overlay" : "")
        + (ShowTopbar ? "" : " fdy-app--no-topbar")
        + (BottomNavContent is null ? "" : " fdy-app--has-bottomnav");
```

`adapters/blazor/FdyAppShell.razor`, after `<div class="fdy-app__backdrop"></div>`:

```razor
    @BottomNavContent
```

- [ ] **Step 6: Run the tests, then mutation-check the "nothing" test**

```bash
node --test browser/shell-regions-wrappers.mjs browser/bottom-nav.mjs
npm run test:blazor
npm run typecheck:react && npm run typecheck:vue
```

Expected: all pass. Then mutate each stack so the class is always added (Vue: `:class="[shellClass,
'fdy-app--has-bottomnav']"`; React: `const bottomClass: string = ' fdy-app--has-bottomnav';`) and see the "no
bottom nav" test fail for both; revert. That proves the test reads the class and is not passing by default.

- [ ] **Step 7: Document it in COMPONENTS.md**

In the FdyAppShell props table, after the `banner?` row:

```markdown
| `bottomnav?` | `ReactNode` | React. An optional phone navigation, your own `<nav class="fdy-bottomnav">`, rendered as the shell root's last child; the root then gains `fdy-app--has-bottomnav`, which keeps the last row of `<main>` clear of the bar. Leave it out for any other phone navigation: with nothing passed the shell renders exactly what it did before. Vue: the `bottomnav` slot. Blazor `BottomNavContent`. |
```

In the Blazor paragraph under that table, add `BottomNavContent` to the list of `RenderFragment`s and extend the
"Omit `BannerContent`" sentence to "Omit `BannerContent` or `BottomNavContent` (leave it null) when there is
none". In the "Bottom navigation" section, after the paragraph that introduces `.fdy-app--has-bottomnav`, add:
"The typed shells do this for you: pass the bar through `bottomnav` (Vue slot, React prop) or
`BottomNavContent` (Blazor)."

- [ ] **Step 8: Commit**

`feat(app-shell): an optional bottom nav region in the typed shells`, body: the region is a choice; with none
the shell is unchanged.


---

### Task 3: The identity, its brief, and the node checks

Spec §3 and §10.1 items 1, 5, 6 and 8. `test/presets.test.mjs` is written here and extended in Tasks 4, 7 and 11.

**Files:**
- Create: `presets/ledger/identity.css`, `presets/ledger/DESIGN.md`, `test/presets.test.mjs`
- Modify: `package.json` (`files`)

**Interfaces:**
- Produces: `presets/ledger/identity.css` (copied byte for byte into the three apps in Task 4);
  `test/presets.test.mjs` with the constants `PRESETS` (folder names under `presets/`), `read(path)`,
  `filesUnder(dir)` and `identityViolations(css)` that later tasks use.

- [ ] **Step 1: Write the failing tests**

`test/presets.test.mjs`:

```js
/* The identity presets (docs/superpowers/specs/2026-12-23-preset-ledger-design.md §10.1). Every check
 * loops over the folders of presets/, so a new preset is covered the moment its folder exists. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

/** Every file under a repo directory, as sorted repo-relative paths with forward slashes. */
const filesUnder = (dir) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(root, join(d.parentPath, d.name)).split('\\').join('/'))
  .sort();

const PRESETS = readdirSync(join(root, 'presets'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name).sort();

test('presets/ holds at least one preset', () => {
  assert.ok(PRESETS.length > 0, 'no preset folder found, the loop below would check nothing');
});

/* ---- 1. The identity contract (USAGE.md §0) ---------------------------------------------------- */

const OWNED = [/^--font-[a-z]+$/, /^--weight-[a-z]+$/, /^--tracking-[a-z]+$/, /^--radius-(xs|sm|md|lg|xl)$/,
  /^--shadow-[1-4]$/, /^--shadow-lift(-hover)?$/, /^--dur-[a-z]+$/, /^--ease-[a-z-]+$/];
const LOCKED = [/^--radius-full$/, /^--bw$/, /^--focus-/];
const SCOPES = [':root', '@media (prefers-color-scheme: dark) :root:not([data-theme="light"])',
  '[data-theme="dark"]', '[data-theme="light"]'];
const isShadow = (prop) => prop.startsWith('--shadow-');

/** Why an identity file breaks the USAGE.md §0 contract, one sentence per problem; empty when it keeps
 *  it. Pure, so sub-project C's check_identity can lift it as it is. */
function identityViolations(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const problems = [];
  const blocks = [];
  const re = /(@media[^{]+)\{\s*([^{}]+)\{([^}]*)\}\s*\}|([^{}@]+)\{([^}]*)\}/g;
  let last = 0;
  for (let m = re.exec(src); m !== null; m = re.exec(src)) {
    const gap = src.slice(last, m.index).trim();
    if (gap !== '') problems.push(`text outside a token block: ${gap}`);
    last = re.lastIndex;
    const scope = (m[1] !== undefined ? `${m[1]} ${m[2]}` : m[4]).replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
    const body = m[1] !== undefined ? m[3] : m[5];
    const decls = body.split(';').map((d) => d.trim()).filter((d) => d !== '').map((d) => {
      const i = d.indexOf(':');
      return { prop: d.slice(0, i).trim(), value: d.slice(i + 1).trim() };
    });
    blocks.push({ scope, decls });
  }
  const tail = src.slice(last).trim();
  if (tail !== '') problems.push(`text outside a token block: ${tail}`);

  const order = blocks.map((b) => SCOPES.indexOf(b.scope));
  blocks.forEach((b, i) => { if (order[i] === -1) problems.push(`selector "${b.scope}" is not one of the four scopes of USAGE.md §0`); });
  if (order.some((o, i) => i > 0 && o !== -1 && o <= order[i - 1])) problems.push(`blocks out of order: ${blocks.map((b) => b.scope).join(' | ')}`);
  for (const b of blocks) {
    for (const { prop, value } of b.decls) {
      if (LOCKED.some((r) => r.test(prop))) problems.push(`${prop} is an accessibility contract and is never overridden`);
      else if (!OWNED.some((r) => r.test(prop))) problems.push(`${prop} is not a token the app owns`);
      if (value === '') problems.push(`${prop} has no value`);
      if (b.scope !== ':root' && !isShadow(prop)) problems.push(`${prop} has no dark value and belongs in :root only (in "${b.scope}")`);
    }
  }
  const shadowsIn = (scope) => (blocks.find((b) => b.scope === scope)?.decls ?? []).filter((d) => isShadow(d.prop)).map((d) => d.prop).sort().join(',');
  if (shadowsIn(':root') !== '' || blocks.length > 1) {
    const want = shadowsIn(':root');
    for (const scope of SCOPES.slice(1)) {
      if (shadowsIn(scope) !== want) problems.push(`"${scope}" sets [${shadowsIn(scope)}], the light :root sets [${want}]: shadows need all four blocks with the same tokens`);
    }
  }
  return problems;
}

test('identityViolations rejects what the contract forbids (the checker checks)', () => {
  const ok = ':root{--radius-md:3px;--shadow-1:a}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--shadow-1:b}}[data-theme="dark"]{--shadow-1:b}[data-theme="light"]{--shadow-1:a}';
  assert.deepEqual(identityViolations(ok), []);
  assert.notDeepEqual(identityViolations(':root{--bw:2px}'), [], 'a locked token');
  assert.notDeepEqual(identityViolations(':root{--color-primary:red}'), [], 'a token the app does not own');
  assert.notDeepEqual(identityViolations('.card{--radius-md:3px}'), [], 'a selector outside the four scopes');
  assert.notDeepEqual(identityViolations(':root{--shadow-1:a}'), [], 'a shadow with no dark blocks');
  assert.notDeepEqual(identityViolations('[data-theme="light"]{--shadow-1:a}:root{--shadow-1:a}'), [], 'blocks out of order');
  assert.notDeepEqual(identityViolations('@font-face{font-family:x}:root{--radius-md:3px}'), [], 'a font load');
});

for (const name of PRESETS) {
  test(`presets/${name}/identity.css keeps the identity contract`, () => {
    assert.deepEqual(identityViolations(read(`presets/${name}/identity.css`)), []);
  });
}

/* ---- 5. The brief is filled -------------------------------------------------------------------- */

/** The labels of USAGE.md §0's brief template: each template line up to and including its first colon. */
const BRIEF_LABELS = (() => {
  const usage = read('USAGE.md');
  const start = usage.indexOf('## Design brief\n');
  const body = usage.slice(start, usage.indexOf('```', start)).split('\n').slice(1);
  return body.filter((l) => l.startsWith('- ')).map((l) => l.slice(2, l.indexOf(':') + 1));
})();

test('the brief template still has its eight lines (the extraction works)', () => {
  assert.equal(BRIEF_LABELS.length, 8, `found ${JSON.stringify(BRIEF_LABELS)}`);
});

for (const name of PRESETS) {
  test(`presets/${name}/DESIGN.md fills every line of the brief`, () => {
    const lines = read(`presets/${name}/DESIGN.md`).split('\n');
    assert.ok(lines.includes('## Design brief'), 'no "## Design brief" heading');
    for (const label of BRIEF_LABELS) {
      const line = lines.find((l) => l.startsWith(`- ${label}`));
      assert.ok(line !== undefined, `no line for "${label}"`);
      assert.ok(line.slice(label.length + 2).trim().split(/\s+/).length >= 3, `"${label}" is not filled in`);
    }
  });
}

/* ---- 6. Shipped: every file under presets/ is listed in files, one by one ----------------------- */

test('every file under presets/ ships, and every presets/ entry in files exists', () => {
  const listed = JSON.parse(read('package.json')).files.filter((f) => f === 'presets' || f.startsWith('presets/'));
  const onDisk = filesUnder('presets');
  assert.deepEqual(onDisk.filter((f) => !listed.includes(f)), [], 'on disk but not in package.json files');
  assert.deepEqual(listed.filter((f) => !onDisk.includes(f)), [], 'in package.json files but not a file on disk (a directory entry ships whatever lands in it)');
});

/* ---- 8. No external request -------------------------------------------------------------------- */

/** Every page a preset is opened through: the vanilla page and each example app's host page. */
const PAGES = () => [
  ...PRESETS.map((n) => `presets/${n}/index.html`),
  ...['examples/vue-presets', 'examples/react-presets', 'examples/blazor-presets/wwwroot']
    .filter((d) => existsSync(join(root, d)))
    .flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`)),
].filter((p) => existsSync(join(root, p)));

test('no preset page or host page requests anything from another origin', () => {
  const offenders = PAGES().flatMap((p) => [...read(p).matchAll(/\b(?:href|src)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]*)/gi)].map((m) => `${p}: ${m[1]}`));
  assert.deepEqual(offenders, []);
});
```

Run: `node --test test/presets.test.mjs`. Expected: FAIL. `presets/` does not exist, so `readdirSync` throws
`ENOENT`. That is the red for this step.

- [ ] **Step 2: Write `presets/ledger/identity.css`**

```css
/* ledger identity. Copy into your app as app.identity.css and load it after @cahyo-dimas/freeday/css.
   Owned tokens only (USAGE.md §0): type, shape, depth and motion. The axes live on <html>:
   data-primary="indigo" data-neutral="grey" data-density="compact" (touch on a phone).
   Loads no font. IBM Plex Sans and JetBrains Mono come from the system or from your own @font-face. */
:root {
  --font-display: 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, sans-serif;
  --radius-xs: 2px;
  --radius-sm: 2px;
  --radius-md: 3px;
  --radius-lg: 4px;
  --radius-xl: 6px;
  --dur-fast: 80ms;
  --dur-base: 120ms;
  --dur-slow: 180ms;
  /* Borders carry depth. --shadow-1 stays a hairline, not none: the switch thumb and table edges read it. */
  --shadow-1: 0 1px 0 rgba(16,14,30,.06);
  --shadow-2: 0 1px 2px rgba(16,14,30,.06);
  --shadow-3: 0 4px 12px -2px rgba(16,14,30,.12),0 1px 2px rgba(16,14,30,.08);
  --shadow-4: 0 16px 32px -8px rgba(16,14,30,.20),0 2px 6px rgba(16,14,30,.08);
  --shadow-lift: 0 1px 0 rgba(16,14,30,.06);
  --shadow-lift-hover: 0 1px 0 rgba(16,14,30,.06);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --shadow-1: 0 1px 0 rgba(0,0,0,.5);
    --shadow-2: 0 1px 2px rgba(0,0,0,.5);
    --shadow-3: 0 6px 16px -2px rgba(0,0,0,.6),0 1px 2px rgba(0,0,0,.5);
    --shadow-4: 0 20px 40px -8px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.5);
    --shadow-lift: 0 1px 0 rgba(0,0,0,.5);
    --shadow-lift-hover: 0 1px 0 rgba(0,0,0,.5);
  }
}
[data-theme="dark"] {
  --shadow-1: 0 1px 0 rgba(0,0,0,.5);
  --shadow-2: 0 1px 2px rgba(0,0,0,.5);
  --shadow-3: 0 6px 16px -2px rgba(0,0,0,.6),0 1px 2px rgba(0,0,0,.5);
  --shadow-4: 0 20px 40px -8px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.5);
  --shadow-lift: 0 1px 0 rgba(0,0,0,.5);
  --shadow-lift-hover: 0 1px 0 rgba(0,0,0,.5);
}
[data-theme="light"] {
  --shadow-1: 0 1px 0 rgba(16,14,30,.06);
  --shadow-2: 0 1px 2px rgba(16,14,30,.06);
  --shadow-3: 0 4px 12px -2px rgba(16,14,30,.12),0 1px 2px rgba(16,14,30,.08);
  --shadow-4: 0 16px 32px -8px rgba(16,14,30,.20),0 2px 6px rgba(16,14,30,.08);
  --shadow-lift: 0 1px 0 rgba(16,14,30,.06);
  --shadow-lift-hover: 0 1px 0 rgba(16,14,30,.06);
}
```

- [ ] **Step 3: Write `presets/ledger/DESIGN.md`**

Every brief line starts with the template's label verbatim (the test matches on it). Content is spec §3.4, in
English like the rest of the repo docs, then one reason per decision:

```markdown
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
```

- [ ] **Step 4: List both files in `package.json` `files`**

Add, after `"docs/screen-states.md"`:

```json
    "presets/ledger/identity.css",
    "presets/ledger/DESIGN.md"
```

- [ ] **Step 5: Run the tests and mutation-check them**

```bash
node --test test/presets.test.mjs
```

Expected: PASS. Then, one at a time, and revert each: add `--bw: 2px;` to the `:root` block (identity test
fails); move the `[data-theme="light"]` block above `[data-theme="dark"]` (fails on order); delete the `Mood`
line of `DESIGN.md` (brief test fails); remove `"presets/ledger/DESIGN.md"` from `files` (shipped test fails).

- [ ] **Step 6: Commit**

`feat(presets): the ledger identity and its brief, with the node checks every preset runs`

---

### Task 4: The three example apps, the targets and the smoke scenario

Spec §2.2, §9.1, §10.1 items 2, 3 and 10, §10.2 (targets), §10.3, and the build order's Blazor proof (§13.2).
Each app renders a stub of the screen: the shell titled `Buku besar`, the header action `#new-journal` above the
phone width, and `#new-journal-mobile` in an action bar on a phone. Tasks 5 to 10 replace the stubs.

**Do the Blazor app first** (Steps 1 to 4). If its host page does not boot with the identity applied and zero
console errors, stop and report BLOCKED: the structure goes back to the owner (§2.2), and nothing else in this
task is built.

**Files:**
- Create: `examples/blazor-presets/{FreedayBlazorPresets.csproj, Program.cs, App.razor, _Imports.razor, .gitignore, README.md}`, `Pages/NotFound.razor`, `Pages/Ledger/{Ledger.razor, Ledger.razor.cs}`, `wwwroot/ledger.html`, `wwwroot/ledger/{identity.css, identity.js, layout.js}`
- Create: `examples/vue-presets/{package.json, package-lock.json, vite.config.ts, tsconfig.json, env.d.ts, .gitignore, README.md, ledger.html}`, `src/ledger/{main.ts, Ledger.vue, identity.css, layout.ts, useMedia.ts}`
- Create: `examples/react-presets/` with the same files, `src/ledger/{main.tsx, Ledger.tsx, identity.css, layout.ts, useMedia.ts}`
- Create: `presets/ledger/index.html` (stub), `browser/preset-targets.mjs`, `browser/preset-ledger.mjs`
- Modify: `test/presets.test.mjs`, `package.json` (`files`, `test:browser`), `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `identity.css` (Task 3); `FdyAppShell` `bottomnav` (Task 2) is not used by the stub yet.
- Produces:
  - `browser/preset-targets.mjs`: `export const STACKS: string[]` (`['vanilla', 'vanilla-file', 'vue', 'react', 'blazor']`),
    `export function skipFor(stack: string): string | false`, and
    `export async function presetTargets(name: string, stacks: string[]): Promise<{ url(stack: string, query: string): string, close(): Promise<void> }>`.
    `query` is `''` or starts with `?`. The repo server also serves `?as-copied` (Task 7).
  - `src/ledger/layout.ts` (Vue and React, byte-identical): `PHONE: string`, `WIDE: string`, `followDensity(): void`.
  - `src/ledger/useMedia.ts`: Vue `useMedia(query: string): Ref<boolean>`; React `useMedia(query: string): boolean`.
  - Blazor `wwwroot/ledger/layout.js`: `window.ledgerLayout.watch(dotnetRef)` returns `{ dispose(): void }` and
    calls `dotnetRef.invokeMethodAsync('OnLayout', phone: boolean, wide: boolean)` at once and on every change.

The favicon line used by every page here (the docs pages' inline SVG, so the browser asks for no `/favicon.ico`):

```html
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Crect width=%2716%27 height=%2716%27 rx=%274%27 fill=%27%232050d8%27/%3E%3C/svg%3E">
```

- [ ] **Step 1: Scaffold `examples/blazor-presets`**

`FreedayBlazorPresets.csproj`: copy `examples/blazor-faktur/FreedayBlazorFaktur.csproj` and change
`RootNamespace` to `FreedayBlazorPresets`, add `<OverrideHtmlAssetPlaceholders>true</OverrideHtmlAssetPlaceholders>`
to the first `PropertyGroup` (it rewrites the `#[.{fingerprint}]` placeholder in every host page, which the
2026-12-23 spike proved for two pages), and keep the `CopyFreedayAssets` target exactly.

`Program.cs`:

```csharp
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using FreedayBlazorPresets;

// One app, one host page per preset (wwwroot/<name>.html), each routed to its own root page by App.razor.
var builder = WebAssemblyHostBuilder.CreateDefault(args);
builder.RootComponents.Add<App>("#app");

await builder.Build().RunAsync();
```

`App.razor`:

```razor
@* Each preset's host page (wwwroot/<name>.html) is routed to its page, @page "/<name>.html". *@
<Router AppAssembly="@typeof(App).Assembly" NotFoundPage="typeof(Pages.NotFound)">
    <Found Context="routeData">
        <RouteView RouteData="@routeData" />
    </Found>
</Router>
```

`Pages/NotFound.razor`:

```razor
@page "/not-found"
<div class="fdy-state" role="status">
    <p class="fdy-state__title">Halaman tidak ditemukan</p>
</div>
```

`_Imports.razor`:

```razor
@using System.Net.Http
@using Microsoft.AspNetCore.Components
@using Microsoft.AspNetCore.Components.Routing
@using Microsoft.AspNetCore.Components.Web
@using Microsoft.JSInterop
@using FreedayBlazorPresets
@using FreedayBlazorPresets.Pages
@using Freeday.Blazor
```

`.gitignore`: `bin/`, `obj/`, `wwwroot/freeday/` (one per line, as in `blazor-faktur`).

`wwwroot/ledger.html`:

```html
<!doctype html>
<html lang="id" data-primary="indigo" data-neutral="grey" data-density="compact">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Buku besar · ledger (Blazor)</title>
  <base href="/">
  FAVICON-LINE
  <!-- The kit's fonts are not shipped and this page loads none: the stacks fall back to system fonts. -->
  <link rel="stylesheet" href="freeday/freeday.bundle.css">
  <link rel="stylesheet" href="ledger/identity.css">
  <script src="ledger/identity.js"></script>
  <script type="importmap"></script>
</head>
<body>
  <div id="app"></div>
  <script src="freeday/freeday.js"></script>
  <script src="freeday/freeday-blazor.js"></script>
  <script src="ledger/layout.js"></script>
  <script src="_framework/blazor.webassembly#[.{fingerprint}].js"></script>
</body>
</html>
```

(`FAVICON-LINE` is the favicon line above, written out.)

`wwwroot/ledger/identity.css`: a byte-identical copy of `presets/ledger/identity.css`.

`wwwroot/ledger/identity.js`:

```js
/* ledger: density follows the viewport. Compact on a desk, touch (44px targets) on a phone, switched at the
   width where the shell swaps sidebar for drawer (breakpoints.nav = 721; test/presets.test.mjs ties the
   literal to it). Load it in <head>, after identity.css, so the first paint already has the right size. */
(function () {
  var phone = window.matchMedia('(max-width: 720.98px)');
  function apply() { document.documentElement.setAttribute('data-density', phone.matches ? 'touch' : 'compact'); }
  apply();
  phone.addEventListener('change', apply);
})();
```

`wwwroot/ledger/layout.js`:

```js
/* ledger: tells the page which layout tier it is in. phone = up to breakpoints.nav (the bottom nav and the
   action bar), wide = from breakpoints.lg (the detail beside the register). Calls OnLayout(phone, wide) at
   once and on every change; dispose() stops it. */
window.ledgerLayout = {
  watch: function (dotnet) {
    var phone = window.matchMedia('(max-width: 720.98px)');
    var wide = window.matchMedia('(min-width: 1280px)');
    function send() { return dotnet.invokeMethodAsync('OnLayout', phone.matches, wide.matches); }
    phone.addEventListener('change', send);
    wide.addEventListener('change', send);
    send();
    return { dispose: function () { phone.removeEventListener('change', send); wide.removeEventListener('change', send); } };
  }
};
```

`Pages/Ledger/Ledger.razor` (stub):

```razor
@page "/ledger.html"
@namespace FreedayBlazorPresets.Pages.Ledger
@implements IAsyncDisposable

<FdyAppShell Title="Buku besar" ToggleLabel="Navigasi">
    <BrandContent><span class="fdy-app__brand"><span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Pembukuan</span></span></span></BrandContent>
    <ChildContent>
        @if (!_phone)
        {
            <button id="new-journal" class="fdy-btn" type="button">Jurnal baru</button>
        }
        @if (_phone)
        {
            <div class="fdy-actionbar">
                <button id="new-journal-mobile" class="fdy-btn" type="button">Jurnal baru</button>
            </div>
        }
    </ChildContent>
</FdyAppShell>
```

`Pages/Ledger/Ledger.razor.cs` (stub):

```csharp
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>The ledger preset's page. Layout tier comes from wwwroot/ledger/layout.js.</summary>
public partial class Ledger : ComponentBase, IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = default!;

    private DotNetObjectReference<Ledger>? _self;
    private IJSObjectReference? _layout;
    private bool _phone;
    private bool _wide;

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!firstRender) return;
        _self = DotNetObjectReference.Create(this);
        _layout = await JS.InvokeAsync<IJSObjectReference>("ledgerLayout.watch", _self);
    }

    /// <summary>Called by layout.js at once and whenever the viewport crosses a tier.</summary>
    [JSInvokable]
    public void OnLayout(bool phone, bool wide)
    {
        _phone = phone;
        _wide = wide;
        StateHasChanged();
    }

    public async ValueTask DisposeAsync()
    {
        if (_layout is not null)
        {
            await _layout.InvokeVoidAsync("dispose");
            await _layout.DisposeAsync();
        }
        _self?.Dispose();
    }
}
```

If the `.razor` file and the code-behind disagree on namespace, keep `@namespace` and the C# namespace equal;
`App.razor` finds the page through the assembly, so the namespace is free.

`README.md` (short, English, like the faktur READMEs): what the app is (one page per preset), how to run
(`dotnet run`, then open `/ledger.html`), that it needs the .NET 10 SDK and `npm run build` at the repo root
first, and that adopting a preset means copying `Pages/<Name>/`, `wwwroot/<name>/` and the host page's `<head>`
lines into the app's `wwwroot/index.html`.

- [ ] **Step 2: Build it with warnings as errors**

```bash
node tokens/build.mjs
dotnet build examples/blazor-presets -warnaserror
```

Expected: `Build succeeded`, 0 warnings. If `NotFoundPage` warns or errors under `-warnaserror`, use the form the
net10 template itself generates (`dotnet new blazorwasm -o <scratch> --empty`, then read its `App.razor`).

- [ ] **Step 3: Write `browser/preset-targets.mjs`**

```js
/* Targets for the identity preset scenarios (spec §10.2), written once for every preset.
 *
 * Builds the Vue and React preset apps with Vite and publishes the Blazor one, into temporary directories,
 * serves each output and the repository over HTTP, and hands a scenario the URL of its page on each target:
 *   vanilla       http  /presets/<name>/
 *   vanilla-file  file  presets/<name>/index.html, the way an agent opens it from node_modules
 *   vue, react    http  /<name>.html in the built app
 *   blazor        http  /<name>.html in the published app
 * The repository server also answers `?as-copied` on a preset page with the page as an app holds it after
 * copying: the demo bar's script tag and the one marked hook line removed (Task 7).
 *
 * ponytail: every spec process builds its own copy. With several preset-*.mjs running at once, share one
 * build behind a lock when the suite gets slow. */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(HERE);
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.wasm': 'application/wasm', '.dat': 'application/octet-stream', '.md': 'text/markdown',
};

export const STACKS = ['vanilla', 'vanilla-file', 'vue', 'react', 'blazor'];

const noChrome = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const noDotnet = spawnSync('dotnet', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'no dotnet SDK' : false;

/** Why a stack's tests skip on this machine, or false when they run. */
export function skipFor(stack) {
  if (!STACKS.includes(stack)) throw new Error(`skipFor: unknown stack "${stack}", expected one of ${STACKS.join(', ')}`);
  return noChrome || (stack === 'blazor' ? noDotnet : false);
}

/** A preset page as an app holds it after copying: no demo bar script, no marked hook line. */
export function asCopied(html) {
  return html.split('\n').filter((l) => !l.includes('demo-bar.js') && !l.includes('// demo: delete when copying')).join('\n');
}

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} (in ${cwd}) exited ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
}

function buildVite(app) {
  const cwd = join(REPO, 'examples', app);
  const vite = join(cwd, 'node_modules', '.bin', 'vite');
  if (!existsSync(vite)) throw new Error(`examples/${app} is not installed: run npm ci --prefix examples/${app}`);
  const out = mkdtempSync(join(tmpdir(), `${app}-`));
  run(vite, ['build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], cwd);
  return out;
}

function publishBlazor() {
  const out = mkdtempSync(join(tmpdir(), 'blazor-presets-'));
  run('dotnet', ['publish', join(REPO, 'examples', 'blazor-presets'), '-c', 'Release', '-o', out, '-v', 'quiet', '--nologo'], REPO);
  return { root: join(out, 'wwwroot'), cleanup: out };
}

/** Serve `dir` on a free port. A path ending in / serves its index.html. `rewrite(path, query, body)`
 *  may change an HTML body before it is sent. */
async function serve(dir, rewrite) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const rel = decodeURIComponent(url.pathname);
    const path = normalize(join(dir, rel.endsWith('/') ? rel + 'index.html' : rel));
    if (path !== dir && !path.startsWith(dir + sep)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(path);
      const type = TYPES[extname(path)] ?? 'application/octet-stream';
      const sent = type === 'text/html' ? rewrite(path, url.searchParams, body.toString('utf8')) : body;
      res.writeHead(200, { 'content-type': type }).end(sent);
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(String(e.code ?? e));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(() => r())) };
}

/** Build and serve what `stacks` need for preset `name`. Call once, in `before`. */
export async function presetTargets(name, stacks) {
  const servers = [];
  const temps = [];
  const origins = {};
  const keep = (html) => html;
  if (stacks.includes('vanilla')) {
    const s = await serve(REPO, (path, query, html) => (query.has('as-copied') ? asCopied(html) : keep(html)));
    servers.push(s);
    origins.vanilla = s.origin;
  }
  for (const [stack, app] of [['vue', 'vue-presets'], ['react', 'react-presets']]) {
    if (!stacks.includes(stack)) continue;
    const out = buildVite(app);
    temps.push(out);
    const s = await serve(out, (path, query, html) => keep(html));
    servers.push(s);
    origins[stack] = s.origin;
  }
  if (stacks.includes('blazor')) {
    const pub = publishBlazor();
    temps.push(pub.cleanup);
    const s = await serve(pub.root, (path, query, html) => keep(html));
    servers.push(s);
    origins.blazor = s.origin;
  }
  const page = pathToFileURL(join(REPO, 'presets', name, 'index.html')).href;
  return {
    url(stack, query) {
      if (query !== '' && !query.startsWith('?')) throw new Error(`url: query must be '' or start with ?, got "${query}"`);
      if (stack === 'vanilla-file') return page + query;
      if (origins[stack] === undefined) throw new Error(`url: stack "${stack}" was not built (asked for ${stacks.join(', ')})`);
      return stack === 'vanilla' ? `${origins.vanilla}/presets/${name}/${query}` : `${origins[stack]}/${name}.html${query}`;
    },
    async close() {
      await Promise.all(servers.map((s) => s.close()));
      for (const t of temps) rmSync(t, { recursive: true, force: true });
    },
  };
}
```

- [ ] **Step 4: Write the smoke scenario and prove the Blazor host page**

`browser/preset-ledger.mjs` (this task's version; Tasks 5 to 7 append to it):

```js
/* Browser scenario: the ledger identity preset (spec §10.2) on every target. Run via `npm run test:browser`.
 * Real CDP mouse and keyboard only. The smoke tests run on every stack from the start; the full scenario runs
 * on the stacks in FULL, and each stack joins FULL once its screen passes (plan Tasks 8 to 10). Every stack
 * renders the same DOM contract (spec §9.3), so every assertion is written once. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { withPage } from './harness.mjs';
import { STACKS, presetTargets, skipFor } from './preset-targets.mjs';

const FULL = ['vanilla', 'vanilla-file'];
const live = STACKS.filter((s) => skipFor(s) === false);
let targets = null;
before(async () => { if (live.length > 0) targets = await presetTargets('ledger', live); });
after(async () => { if (targets !== null) await targets.close(); });

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const TITLE = `document.querySelector('.fdy-app__title')?.textContent.trim() === 'Buku besar'`;

/** Load `query` on `stack` at a viewport, reloaded at that size so the page starts there. */
async function at(p, w, h, ready) {
  await p.setViewport(w, h);
  await p.evalJS('window.__sized = true');
  await p.cmd('Page.reload', {});
  await p.waitFor(`window.__sized === undefined && document.readyState === 'complete'`, { timeout: 30000 });
  await p.waitFor(ready, { timeout: 30000 });
}

for (const stack of STACKS) {
  test(`${stack}: loads clean at 1280px and 390px with the ledger identity applied`, { skip: skipFor(stack) }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const [w, h, density, control] of [[1280, 900, 'compact', '#new-journal'], [390, 844, 'touch', '#new-journal-mobile']]) {
        await at(p, w, h, TITLE);
        await p.waitFor(`!!document.querySelector(${JSON.stringify(control)})`, { timeout: 10000 });
        const look = await json(p, `(() => { const s = getComputedStyle(document.documentElement); const d = document.documentElement.dataset;
          return { primary: d.primary, neutral: d.neutral, density: d.density, radius: s.getPropertyValue('--radius-md').trim(),
            shadow: s.getPropertyValue('--shadow-1').trim(), control: document.querySelector(${JSON.stringify(control)}).getBoundingClientRect().height }; })()`);
        assert.deepEqual(look, { primary: 'indigo', neutral: 'grey', density, radius: '3px', shadow: '0 1px 0 rgba(16,14,30,.06)', control: density === 'compact' ? 32 : 44 }, `at ${w}px`);
        assert.deepEqual(p.errors, [], `errors at ${w}px`);
      }
    });
  });
}
```

Add `browser/preset-ledger.mjs` to `test:browser` in `package.json`. Run only the Blazor case first:

```bash
node --test --test-name-pattern="^blazor" browser/preset-ledger.mjs
```

Expected: PASS. This is the §2.2 proof: one WebAssembly project, one host page routed to its page, its own
`<html>` axes and identity, zero console errors. If it fails for any reason other than a typo, stop and report
BLOCKED with the output.

- [ ] **Step 5: Scaffold `examples/vue-presets`**

`package.json`:

```json
{
  "name": "freeday-example-vue-presets",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "description": "Freeday identity presets in Vue 3: one page per preset (ledger.html), each with its own identity.",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "vue-tsc --noEmit"
  },
  "dependencies": {
    "@cahyo-dimas/freeday": "file:../..",
    "vue": "^3.5.0"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^5.2.0",
    "typescript": "5.9.3",
    "vite": "^6.0.0",
    "vue-tsc": "3.3.7"
  }
}
```

`typescript` and `vue-tsc` are pinned to `tools/vue-strict`'s versions: vue-tsc does not support the
TypeScript 7 the root runs. This refines spec §10.1 item 10; Step 9 writes the check that way and the plan's
commit records it in the spec.

`vite.config.ts`:

```ts
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Every *.html in the app root is a page, one per preset: a new preset adds its page and its folder under
// src/, never config.
const root: string = fileURLToPath(new URL('.', import.meta.url));
const pages: Record<string, string> = Object.fromEntries(
  readdirSync(root).filter((f: string): boolean => f.endsWith('.html')).map((f: string): [string, string] => [f.slice(0, -5), root + f]),
);

export default defineConfig({
  plugins: [vue()],
  build: { rollupOptions: { input: pages } },
});
```

`tsconfig.json`: copy `examples/vue-faktur/tsconfig.json`.

`env.d.ts` (the kit's own types stay visible; no untyped `declare module '@cahyo-dimas/freeday'`):

```ts
/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>;
  export default component;
}
```

`.gitignore`: `node_modules/`, `dist/`, `*.tsbuildinfo` (check whether the root `.gitignore` already ignores
`node_modules/`; list only what it does not).

`ledger.html`:

```html
<!doctype html>
<html lang="id" data-primary="indigo" data-neutral="grey" data-density="compact">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Buku besar · ledger (Vue)</title>
  FAVICON-LINE
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/ledger/main.ts"></script>
</body>
</html>
```

`src/ledger/identity.css`: byte-identical copy of `presets/ledger/identity.css`.

`src/ledger/layout.ts` (framework-free, byte-identical in the React app):

```ts
import { breakpoints } from '@cahyo-dimas/freeday/breakpoints';

/** Up to the width where the shell swaps sidebar for drawer: the bottom nav, the action bar, touch density. */
export const PHONE: string = `(max-width: ${breakpoints.nav - 0.02}px)`;
/** Wide enough for the journal detail beside the register instead of in a drawer. */
export const WIDE: string = `(min-width: ${breakpoints.lg}px)`;

/** Compact on a desk, touch (44px targets) on a phone: set once at start, then kept in step with the viewport. */
export function followDensity(): void {
  const phone: MediaQueryList = window.matchMedia(PHONE);
  const apply = (): void => {
    document.documentElement.setAttribute('data-density', phone.matches ? 'touch' : 'compact');
  };
  apply();
  phone.addEventListener('change', apply);
}
```

`src/ledger/useMedia.ts` (Vue):

```ts
import { onBeforeUnmount, ref } from 'vue';
import type { Ref } from 'vue';

/** Whether a media query matches, kept current until the component unmounts. */
export function useMedia(query: string): Ref<boolean> {
  const list: MediaQueryList = window.matchMedia(query);
  const matches: Ref<boolean> = ref(list.matches);
  const update = (): void => { matches.value = list.matches; };
  list.addEventListener('change', update);
  onBeforeUnmount((): void => { list.removeEventListener('change', update); });
  return matches;
}
```

`src/ledger/main.ts`:

```ts
import { createApp } from 'vue';
import '@cahyo-dimas/freeday/css';
import './identity.css';
import '@cahyo-dimas/freeday';
import { followDensity } from './layout';
import Ledger from './Ledger.vue';

followDensity();
createApp(Ledger).mount('#app');
```

`src/ledger/Ledger.vue` (stub):

```vue
<script setup lang="ts">
import { FdyAppShell } from '@cahyo-dimas/freeday/vue';
import { PHONE } from './layout';
import { useMedia } from './useMedia';
import type { Ref } from 'vue';

const phone: Ref<boolean> = useMedia(PHONE);
</script>

<template>
  <FdyAppShell title="Buku besar" toggle-label="Navigasi">
    <template #brand><span class="fdy-app__brand"><span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Pembukuan</span></span></span></template>
    <button v-if="!phone" id="new-journal" class="fdy-btn" type="button">Jurnal baru</button>
    <div v-if="phone" class="fdy-actionbar">
      <button id="new-journal-mobile" class="fdy-btn" type="button">Jurnal baru</button>
    </div>
  </FdyAppShell>
</template>
```

`README.md`: the app, `npm install` then `npm run dev` and open `/ledger.html`, `npm run build`,
`npm run typecheck`; adopting = copy `src/<name>/` and the host page's `<html>` attributes and favicon.

Install and lock:

```bash
cd examples/vue-presets && npm install && npm run typecheck && npm run build && cd ../..
```

Expected: typecheck clean, build writes `dist/ledger.html`.

- [ ] **Step 6: Scaffold `examples/react-presets`**

Same layout. `package.json`:

```json
{
  "name": "freeday-example-react-presets",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "description": "Freeday identity presets in React: one page per preset (ledger.html), each with its own identity.",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@cahyo-dimas/freeday": "file:../..",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "5.9.3",
    "vite": "^6.0.0"
  }
}
```

`vite.config.ts`: the Vue one with `import react from '@vitejs/plugin-react';` and `plugins: [react()]`.
`tsconfig.json`: copy `examples/react-faktur/tsconfig.json`. `env.d.ts`: only
`/// <reference types="vite/client" />`. `ledger.html`: the Vue one with title `Buku besar · ledger (React)`,
`<div id="root"></div>` and `src="/src/ledger/main.tsx"`. `src/ledger/identity.css` and `src/ledger/layout.ts`:
byte-identical copies.

`src/ledger/useMedia.ts` (React):

```ts
import { useSyncExternalStore } from 'react';

/** Whether a media query matches, re-rendering when it changes. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange: () => void): (() => void) => {
      const list: MediaQueryList = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return (): void => { list.removeEventListener('change', onChange); };
    },
    (): boolean => window.matchMedia(query).matches,
  );
}
```

`src/ledger/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@cahyo-dimas/freeday/css';
import './identity.css';
import '@cahyo-dimas/freeday';
import { followDensity } from './layout';
import { Ledger } from './Ledger';

followDensity();
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Ledger />
  </StrictMode>,
);
```

`src/ledger/Ledger.tsx` (stub):

```tsx
import type { ReactElement } from 'react';
import { FdyAppShell } from '@cahyo-dimas/freeday/react';
import { PHONE } from './layout';
import { useMedia } from './useMedia';

export function Ledger(): ReactElement {
  const phone: boolean = useMedia(PHONE);
  return (
    <FdyAppShell title="Buku besar" toggleLabel="Navigasi" brand={<span className="fdy-app__brand"><span className="fdy-app__brand-text"><span className="fdy-app__brand-title">Pembukuan</span></span></span>}>
      {!phone ? <button id="new-journal" className="fdy-btn" type="button">Jurnal baru</button> : null}
      {phone ? (
        <div className="fdy-actionbar">
          <button id="new-journal-mobile" className="fdy-btn" type="button">Jurnal baru</button>
        </div>
      ) : null}
    </FdyAppShell>
  );
}
```

```bash
cd examples/react-presets && npm install && npm run typecheck && npm run build && cd ../..
```

- [ ] **Step 7: Write the vanilla stub page**

`presets/ledger/index.html` (stub; Task 5 builds the screen inside it):

```html
<!doctype html>
<html lang="id" data-primary="indigo" data-neutral="grey" data-density="compact">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Buku besar · ledger</title>
  FAVICON-LINE
  <!-- The kit's fonts are not shipped and this page loads none: the stacks fall back to system fonts. -->
  <link rel="stylesheet" href="../../dist/freeday.bundle.css">
  <link rel="stylesheet" href="identity.css" data-identity>
  <script>
    /* Density follows the viewport: compact on a desk, touch (44px) on a phone, switched at the width where
       the shell swaps sidebar for drawer (breakpoints.nav = 721; test/presets.test.mjs ties the literal to it). */
    (function () {
      var phone = window.matchMedia('(max-width: 720.98px)');
      function apply() { document.documentElement.setAttribute('data-density', phone.matches ? 'touch' : 'compact'); }
      apply();
      phone.addEventListener('change', apply);
    })();
  </script>
</head>
<body>
  <div class="fdy-app">
    <aside class="fdy-app__sidebar">
      <span class="fdy-app__brand"><span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Pembukuan</span></span></span>
    </aside>
    <div class="fdy-app__content">
      <header class="fdy-app__topbar">
        <button class="fdy-app__navtoggle" type="button" aria-label="Navigasi">&#9776;</button>
        <h1 class="fdy-app__title">Buku besar</h1>
      </header>
      <main class="fdy-app__main" id="main" tabindex="-1">
        <button id="new-journal" class="fdy-btn" type="button">Jurnal baru</button>
        <div class="fdy-actionbar" id="actionbar" hidden>
          <button id="new-journal-mobile" class="fdy-btn" type="button">Jurnal baru</button>
        </div>
      </main>
    </div>
    <div class="fdy-app__backdrop"></div>
  </div>
  <script src="../../dist/freeday.js"></script>
  <script>
    /* The header action above the phone width, the action bar on a phone. */
    (function () {
      var phone = window.matchMedia('(max-width: 720.98px)');
      function sync() {
        document.getElementById('new-journal').hidden = phone.matches;
        document.getElementById('actionbar').hidden = !phone.matches;
      }
      sync();
      phone.addEventListener('change', sync);
    })();
  </script>
</body>
</html>
```

The shell follows COMPONENTS.md "App shell" (the enhancer in `freeday.js` binds every `.fdy-app`). List `presets/ledger/index.html` in
`package.json` `files`.

- [ ] **Step 8: Run the smoke scenario on all five targets**

```bash
node --test browser/preset-ledger.mjs
```

Expected: 5 pass. Mutation-check: change `--radius-md: 3px` to `4px` in `examples/react-presets/src/ledger/identity.css`
only; the React test fails on `radius`. Revert.

- [ ] **Step 9: Extend `test/presets.test.mjs` with copies, breakpoint literals and versions**

Append:

```js
/* ---- 2. Copies match ---------------------------------------------------------------------------- */

const APPS = { vue: 'examples/vue-presets', react: 'examples/react-presets', blazor: 'examples/blazor-presets' };
const pascal = (name) => name[0].toUpperCase() + name.slice(1);
/** Where each example app keeps a preset's own files. */
const presetDirs = (name) => ({ vue: `${APPS.vue}/src/${name}`, react: `${APPS.react}/src/${name}`, blazorPage: `${APPS.blazor}/Pages/${pascal(name)}`, blazorAssets: `${APPS.blazor}/wwwroot/${name}` });

for (const name of PRESETS) {
  test(`${name}: every example app's identity.css is the preset's, byte for byte`, () => {
    const d = presetDirs(name);
    const want = read(`presets/${name}/identity.css`);
    for (const copy of [`${d.vue}/identity.css`, `${d.react}/identity.css`, `${d.blazorAssets}/identity.css`]) {
      assert.equal(read(copy), want, `${copy} drifted from presets/${name}/identity.css`);
    }
  });

  test(`${name}: every framework-free module and stylesheet is the same file in the Vue and React apps`, () => {
    const d = presetDirs(name);
    /* Framework-free: a .css file, or a .ts file that imports neither vue nor react. Those hold the data,
       the rules and the layout constants, and two copies that can drift are two answers to one question. */
    const shared = readdirSync(join(root, d.vue)).filter((f) => f.endsWith('.css')
      || (f.endsWith('.ts') && !/from ['"](vue|react)['"]/.test(read(`${d.vue}/${f}`))));
    assert.ok(shared.includes('identity.css') && shared.includes('layout.ts'), `found ${shared.join(', ')}`);
    for (const f of shared) {
      assert.ok(existsSync(join(root, d.react, f)), `${d.react}/${f} is missing`);
      assert.equal(read(`${d.react}/${f}`), read(`${d.vue}/${f}`), `${f} differs between the Vue and React apps`);
    }
  });
}

/* ---- 3. Media query literals sit on the kit's breakpoints -------------------------------------- */

test('every media query literal in a preset page or a Blazor interop file is a kit breakpoint', async () => {
  const { breakpoints } = await import('../tokens/breakpoints.mjs');
  const values = Object.values(breakpoints);
  const files = [
    ...PRESETS.map((n) => `presets/${n}/index.html`),
    ...(existsSync(join(root, APPS.blazor, 'wwwroot')) ? filesUnder(`${APPS.blazor}/wwwroot`).filter((f) => f.endsWith('.js') && !f.includes('/freeday/')) : []),
  ].filter((f) => existsSync(join(root, f)));
  const found = files.flatMap((f) => [...read(f).matchAll(/\((max|min)-width:\s*([\d.]+)px\)/g)].map((m) => ({ f, kind: m[1], px: Number(m[2]) })));
  assert.ok(found.length > 0, 'no media query literal found, the regex or the files changed');
  const wrong = found.filter(({ kind, px }) => (kind === 'min' ? !values.includes(px) : !values.some((v) => Math.abs(v - 0.02 - px) < 1e-9)));
  assert.deepEqual(wrong.map(({ f, kind, px }) => `${f}: (${kind}-width: ${px}px)`), [],
    `min-width must be a breakpoint, max-width a breakpoint minus 0.02px (${JSON.stringify(breakpoints)})`);
});

/* ---- 10. The example apps agree on versions --------------------------------------------------- */

test('the preset apps declare the same ranges as each other and the root, and the TypeScript vue-tsc runs', () => {
  const pkg = (p) => JSON.parse(read(`${p}/package.json`));
  const deps = (p) => ({ ...pkg(p).dependencies, ...pkg(p).devDependencies });
  const vue = deps(APPS.vue);
  const react = deps(APPS.react);
  const rootDev = pkg('.').devDependencies;
  const major = (range) => range.replace(/^[^\d]*/, '').split('.')[0];
  for (const dep of Object.keys(vue).filter((d) => d in react)) {
    assert.equal(react[dep], vue[dep], `${dep}: vue-presets ${vue[dep]}, react-presets ${react[dep]}`);
  }
  assert.equal(major(vue.vue), major(rootDev.vue), 'vue major');
  assert.equal(major(react.react), major(rootDev.react), 'react major');
  assert.equal(major(react['react-dom']), major(rootDev['react-dom']), 'react-dom major');
  /* vue-tsc does not run on the TypeScript 7 the root uses, so the apps pin the version tools/vue-strict does. */
  const strict = pkg('tools/vue-strict').devDependencies;
  assert.equal(vue.typescript, strict.typescript, 'vue-presets typescript');
  assert.equal(vue['vue-tsc'], strict['vue-tsc'], 'vue-presets vue-tsc');
});
```

Run `node --test test/presets.test.mjs`. Expected: PASS. Mutation-check each: append a space to
`examples/vue-presets/src/ledger/layout.ts` (copies test fails); change the vanilla literal to `720px` (literal
test fails); set `vite` to `^6.1.0` in one app (versions test fails). Revert each.

- [ ] **Step 10: CI lines**

In `.github/workflows/ci.yml`, after the three faktur lines (56 to 58):

```yaml
      - run: npm ci --prefix examples/vue-presets && npm run --prefix examples/vue-presets typecheck && npm run --prefix examples/vue-presets build
      - run: npm ci --prefix examples/react-presets && npm run --prefix examples/react-presets typecheck && npm run --prefix examples/react-presets build
      - run: dotnet build examples/blazor-presets -warnaserror
```

The browser job already runs everything in `test:browser`, and `preset-targets.mjs` reuses the installs above.
Extend the comment above the faktur lines by one sentence: the preset apps are built the same way, once per
stack, not once per preset.

- [ ] **Step 11: Full gate, then commit**

```bash
node --test
npm run typecheck:react && npm run typecheck:vue
/usr/bin/git status --short   # no dist/, node_modules/, bin/, obj/ or wwwroot/freeday/ from the examples
```

Commit everything under `examples/*-presets/` (lockfiles included), the stub page, the two browser files,
`test/presets.test.mjs`, `package.json` and `ci.yml`:
`feat(presets): one example app per stack, the preset targets and the smoke scenario`.


---

### Task 5: The vanilla screen, read side: data, rules, layout, selection, filters, states

Spec §4, §5, §6, §7.1, §7.2, §9.3. The vanilla page is the reference every other stack is compared with.
Actions (forms, posting, deleting, reversing) are Task 6; this task renders and navigates.

**Files:**
- Create: `presets/ledger/data.js`
- Modify: `presets/ledger/index.html` (the stub becomes the screen), `package.json` (`files`), `test/docs.test.mjs`
- Modify: `browser/preset-ledger.mjs` (append the read-side scenario)

**Interfaces:**
- Produces `window.LedgerData` (classic script, `data.js`):
  - constants `TODAY` (`'2026-12-23'`), `COMPANY`, `ACCOUNTS`, `PERIODS`, `DEFAULT_PERIOD` (`'2026-12'`), `DEFAULT_ACCOUNT` (`'1-1100'`)
  - `loadRegister(period: string, account: string, signal: AbortSignal): Promise<Register>`
  - `saveJournal(input: JournalInput): Promise<Journal>`, `postJournal(number: string): Promise<Journal>`,
    `deleteJournal(number: string): Promise<void>`, `reverseJournal(number: string, date: string, reason: string): Promise<{ original: Journal, reversal: Journal }>` (used in Task 6)
  - Shapes, identical in `data.ts` (Task 8) and `LedgerData.cs` (Task 10):
    `Account { code, name, normal: 'debit' | 'credit' }`, `Period { id: 'YYYY-MM', label, open }`,
    `Line { account, debit, credit, note }` (whole rupiah), `Journal { number, date: 'YYYY-MM-DD', description,
    status: 'draft' | 'posted' | 'reversed', lines, createdBy, createdAt: 'YYYY-MM-DDTHH:mm', postedAt | null,
    reversalOf | null, reversedBy | null, reason | null }`, `Register { period, account, opening, journals }`,
    `JournalInput { number | null, date, description, lines }`.
- Produces the DOM contract of spec §9.3, plus three hooks this plan adds (Task 11 records them in the spec):
  `#period` (holds the month picker, its `.fdy-datepicker__trigger` and panel), `#account` (holds the account
  CFL field, its `.fdy-input-group__btn`), `#detail` (the detail region, in the pane or the drawer), and the
  action value `new` (the empty state's `Jurnal baru`).

- [ ] **Step 1: Write the read-side scenario (it fails: the stub has no register)**

Append to `browser/preset-ledger.mjs`:

```js
/* ---- The read side (plan Task 5) --------------------------------------------------------------- */

const READY = `(() => { const c = document.querySelector('#summary [data-total="closing"]');
  return c !== null && /\\d/.test(c.textContent) && !document.body.innerText.includes('Memuat transaksi'); })()`;
const VISIBLE = (sel) => `(() => { const el = document.querySelector(${JSON.stringify(sel)});
  return el !== null && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'; })()`;
const vis = async (p, sel) => p.evalJS(VISIBLE(sel));

/* The register as a reader sees it: the visible header cells, then each visible row's visible cells. */
const TABLE = `(() => { const shown = (el) => !el.hidden && el.closest('[hidden]') === null && getComputedStyle(el).display !== 'none';
  const t = document.querySelector('#register table');
  return { head: [...t.querySelectorAll('thead th')].filter(shown).map((c) => c.textContent.trim()),
    rows: [...t.querySelectorAll('tbody tr')].filter(shown).map((r) => [...r.children].filter(shown).map((c) => c.textContent.trim())) }; })()`;
const SUMMARY = `Object.fromEntries([...document.querySelectorAll('#summary [data-total]')].map((d) => [d.dataset.total, d.textContent.trim()]))`;
const table = (p) => json(p, TABLE);
const summary = (p) => json(p, SUMMARY);
const firstSeven = (rows) => rows.map((r) => r.slice(0, 7));

const HEAD = ['Tanggal', 'No.', 'Keterangan', 'Debit (Rp)', 'Kredit (Rp)', 'Saldo (Rp)', 'Status'];
const KAS = [
  ['01/12/2026', 'JV-2026-0004', 'Penjualan tunai minggu pertama', '7.250.000', '', '15.750.000', 'Diposting'],
  ['02/12/2026', 'JV-2026-0005', 'Tarik tunai untuk kas kecil', '5.000.000', '', '20.750.000', 'Diposting'],
  ['03/12/2026', 'JV-2026-0006', 'Sewa kantor Desember', '', '6.000.000', '14.750.000', 'Diposting'],
  ['05/12/2026', 'JV-2026-0007', 'Pelunasan piutang Toko Maju', '3.200.000', '', '17.950.000', 'Diposting'],
  ['08/12/2026', 'JV-2026-0008', 'Pembayaran utang pemasok', '', '4.750.000', '13.200.000', 'Diposting'],
  ['10/12/2026', 'JV-2026-0009', 'Penjualan tunai minggu kedua', '2.900.000', '', '16.100.000', 'Dibalik'],
  ['11/12/2026', 'JV-2026-0009-R', 'Pembalikan JV-2026-0009', '', '2.900.000', '13.200.000', 'Diposting'],
  ['11/12/2026', 'JV-2026-0010', 'Penjualan tunai minggu kedua, koreksi', '2.950.000', '', '16.150.000', 'Diposting'],
  ['18/12/2026', 'JV-2026-0012', 'Setor kas ke bank', '', '5.000.000', '11.150.000', 'Diposting'],
  ['20/12/2026', 'JV-2026-0013', 'Penjualan tunai minggu ketiga', '1.800.000', '', '—', 'Draf'],
  ['22/12/2026', 'JV-2026-0014', 'Tagihan listrik dan air', '', '850.000', '—', 'Draf'],
  ['23/12/2026', 'JV-2026-0015', 'Air minum kantor', '', '300.000', '10.850.000', 'Diposting'],
];
const KAS_TOTALS = { opening: '8.500.000', debit: '21.300.000', credit: '18.950.000', closing: '10.850.000' };
const BANK = [
  ['02/12/2026', 'JV-2026-0005', 'Tarik tunai untuk kas kecil', '', '5.000.000', '7.000.000', 'Diposting'],
  ['15/12/2026', 'JV-2026-0011', 'Gaji karyawan Desember', '', '12.500.000', '(5.500.000)', 'Diposting'],
  ['18/12/2026', 'JV-2026-0012', 'Setor kas ke bank', '5.000.000', '', '(500.000)', 'Diposting'],
];
const BANK_TOTALS = { opening: '12.000.000', debit: '5.000.000', credit: '17.500.000', closing: '(500.000)' };

/** Mark the element `expr` evaluates to, so clickCenter can aim at it. */
async function aim(p, expr, what) {
  const ok = await p.evalJS(`(() => { document.querySelectorAll('[data-aim]').forEach((e) => e.removeAttribute('data-aim'));
    const el = ${expr}; if (!el) return false; el.setAttribute('data-aim', ''); return true; })()`);
  assert.equal(ok, true, `nothing to aim at: ${what}`);
  return '[data-aim]';
}
/** Click the first visible element under `scope` whose own text is exactly `text`. */
const clickText = async (p, scope, text) => p.clickCenter(await aim(p,
  `[...document.querySelectorAll(${JSON.stringify(scope)})].find((e) => e.textContent.trim() === ${JSON.stringify(text)} && e.getClientRects().length > 0)`,
  `"${text}" under ${scope}`));
/** Click the register row (table or list, whichever is shown) of journal `no`. */
async function clickRow(p, no) {
  const sel = await aim(p, `(() => { const n = ${JSON.stringify(no)};
    const tr = [...document.querySelectorAll('#register table tbody tr')].find((r) => r.getClientRects().length > 0 && r.children[1]?.textContent.trim() === n);
    if (tr) return tr.children[2];
    return [...document.querySelectorAll('#register-list .fdy-list__row')].find((r) => r.getClientRects().length > 0 && r.textContent.includes(n)); })()`, `row ${no}`);
  await p.clickCenter(sel);
}
const rowCurrent = (p, no) => p.evalJS(`(() => { const n = ${JSON.stringify(no)};
  const tr = [...document.querySelectorAll('#register table tbody tr')].find((r) => r.getClientRects().length > 0 && r.children[1]?.textContent.trim() === n);
  const li = [...document.querySelectorAll('#register-list .fdy-list__row')].find((r) => r.getClientRects().length > 0 && r.textContent.includes(n));
  return (tr ?? li)?.getAttribute('aria-current') ?? null; })()`);
const detailTitle = (p) => p.evalJS(`document.querySelector('#detail-title')?.textContent.trim() ?? null`);
const DRAWER_OPEN = `!!document.querySelector('dialog.fdy-drawer[open] #detail-title')`;

async function pickPeriodNextJanuary(p) {
  await p.clickCenter('#period .fdy-datepicker__trigger');
  await p.waitFor(`document.querySelectorAll('#period .fdy-cal__month').length === 12`);
  await p.clickCenter('#period .fdy-cal__nav[data-fdy-nav="next"]');
  await p.waitFor(`document.querySelector('#period .fdy-cal__title')?.textContent.includes('2027')`);
  await p.clickCenter('#period .fdy-cal__month:nth-child(1)');
}
async function pickAccount(p, scope, code) {
  await p.clickCenter(`${scope} .fdy-input-group__btn`);
  await p.waitFor(`!!document.querySelector('dialog.fdy-modal--cfl[open] .fdy-cfl__row')`, { timeout: 8000 });
  await p.clickCenter(await aim(p, `[...document.querySelectorAll('dialog.fdy-modal--cfl[open] .fdy-cfl__row')].find((r) => r.textContent.includes(${JSON.stringify(code)}))`, `account row ${code}`));
  await p.waitFor(`!document.querySelector('dialog.fdy-modal--cfl[open]')`);
}

for (const stack of FULL) {
  const skip = skipFor(stack);

  test(`${stack}: each width gets its layout tier (spec §6)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      const want = {
        1280: { table: true, list: false, pane: true, bottomnav: false, header: true, actionbar: false, sidebar: true },
        1000: { table: true, list: false, pane: false, bottomnav: false, header: true, actionbar: false, sidebar: true },
        800: { table: false, list: true, pane: false, bottomnav: false, header: true, actionbar: false, sidebar: true },
        390: { table: false, list: true, pane: false, bottomnav: true, header: false, actionbar: true, sidebar: false },
      };
      for (const [w, tier] of Object.entries(want)) {
        await at(p, Number(w), 900, READY);
        const got = {
          table: await vis(p, '#register'), list: await vis(p, '#register-list'),
          pane: await p.evalJS(`(() => { const a = document.querySelector('.fdy-page__aside'); return a !== null && a.getClientRects().length > 0 && a.contains(document.querySelector('#detail')); })()`),
          bottomnav: await vis(p, '.fdy-bottomnav'), header: await vis(p, '#new-journal'), actionbar: await vis(p, '#new-journal-mobile'),
          sidebar: await p.evalJS(`(() => { const r = document.querySelector('.fdy-app__sidebar').getBoundingClientRect(); return r.right > 0 && r.width > 100; })()`),
        };
        assert.deepEqual(got, tier, `at ${w}px`);
      }
      if (await vis(p, '.fdy-bottomnav')) {
        assert.deepEqual(await json(p, `[...document.querySelectorAll('.fdy-bottomnav .fdy-bottomnav__item')].map((a) => a.textContent.trim())`),
          ['Buku besar', 'Akun', 'Laporan', 'Periode']);
      }
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: the Kas register for Desember 2026, row by row, and its summary (spec §4, §5)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      const t = await table(p);
      assert.deepEqual(t.head.slice(0, 7), HEAD);
      assert.deepEqual(firstSeven(t.rows), KAS);
      assert.deepEqual(await summary(p), KAS_TOTALS);
      assert.equal(await p.evalJS(`document.querySelector('#detail').textContent.includes('Pilih transaksi untuk melihat jurnalnya')`), true);
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: Bank goes negative, and negatives read in parentheses (spec §5.1)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await pickAccount(p, '#account', '1-1200');
      await p.waitFor(`${READY} && document.querySelector('#summary [data-total="opening"]').textContent.trim() === '12.000.000'`, { timeout: 8000 });
      assert.deepEqual(firstSeven((await table(p)).rows), BANK);
      assert.deepEqual(await summary(p), BANK_TOTALS);
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: a row opens its journal beside the register (1280) or in a drawer (1000)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      assert.equal(await rowCurrent(p, 'JV-2026-0013'), 'true');
      assert.equal(await p.evalJS(`document.querySelector('#detail-status').textContent.trim()`), 'Draf');
      assert.equal(await p.evalJS(`!!document.querySelector('dialog[open]')`), false, 'no drawer beside a pane');
      await at(p, 1000, 900, READY);
      await clickRow(p, 'JV-2026-0012');
      await p.waitFor(DRAWER_OPEN);
      assert.equal(await detailTitle(p), 'JV-2026-0012');
      assert.equal(await p.evalJS(`document.activeElement?.id`), 'detail-title', 'focus moves to the drawer title');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: on a phone the drawer closes with Escape and focus returns to the row; the action bar opens the form`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 390, 844, READY);
      await clickRow(p, 'JV-2026-0007');
      await p.waitFor(DRAWER_OPEN);
      assert.equal(await rowCurrent(p, 'JV-2026-0007'), 'true');
      await p.pressKey('Escape');
      await p.waitFor(`!document.querySelector('dialog[open]')`);
      assert.equal(await p.evalJS(`(() => { const a = document.activeElement; return a !== null && a.closest('#register-list') !== null && a.textContent.includes('JV-2026-0007'); })()`), true,
        'focus is back on the row that opened the drawer');
      await p.clickCenter('#new-journal-mobile');
      await p.waitFor(VISIBLE('#journal-form'));
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: a status chip hides the running balance; no match offers to clear the filters (spec §5 rule 5)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.clickCenter('#status-chips [data-value="posted"]');
      await p.waitFor(`document.body.innerText.includes('Saldo berjalan disembunyikan selama filter aktif')`);
      const t = await table(p);
      assert.equal(t.head.includes('Saldo (Rp)'), false, 'the running balance column leaves the table');
      assert.deepEqual(t.rows.map((r) => r[1]), ['JV-2026-0004', 'JV-2026-0005', 'JV-2026-0006', 'JV-2026-0007', 'JV-2026-0008', 'JV-2026-0009-R', 'JV-2026-0010', 'JV-2026-0012', 'JV-2026-0015']);
      assert.deepEqual(await summary(p), { opening: '8.500.000', debit: '18.400.000', credit: '18.950.000', closing: '10.850.000' },
        'opening and closing cover the period; the middle two cover the visible posted rows');
      await p.clickCenter('#search');
      await p.insertText('zzz');
      await p.waitFor(`document.querySelector('#register-state')?.textContent.includes('Tidak ada transaksi yang cocok')`);
      await p.clickCenter('#register-state [data-action="clear-filters"]');
      await p.waitFor(`${READY} && !document.body.innerText.includes('Saldo berjalan disembunyikan')`);
      assert.deepEqual(firstSeven((await table(p)).rows), KAS);
      assert.equal(await p.evalJS(`document.querySelector('#search').value`), '');
      assert.equal(await p.evalJS(`document.querySelector('#status-chips [data-value="posted"]').getAttribute('aria-pressed')`), 'false');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: an empty month, a failed load that recovers, and a slow load (spec §7.2)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await pickPeriodNextJanuary(p);
      await p.waitFor(`document.querySelector('#register-state')?.textContent.includes('Belum ada transaksi di Januari 2027')`, { timeout: 8000 });
      assert.deepEqual(await summary(p), { opening: '10.850.000', debit: '0', credit: '0', closing: '10.850.000' });
      assert.equal(await vis(p, '#register-state [data-action="new"]'), true, 'the empty state offers Jurnal baru');
      assert.deepEqual(p.errors, []);
    });
    await withPage(targets.url(stack, '?demo=error'), async (p) => {
      await at(p, 1280, 900, `document.querySelector('#register-state')?.textContent.includes('Transaksi gagal dimuat')`);
      assert.equal(await p.evalJS(`!!document.querySelector('#register-state.fdy-state--danger, #register-state .fdy-state--danger')`), true);
      assert.equal(await p.evalJS(`document.body.innerText.includes('Belum ada transaksi')`), false, 'an error is never the empty state');
      await p.clickCenter('#register-state [data-action="retry"]');
      await p.waitFor(READY, { timeout: 8000 });
      assert.deepEqual(firstSeven((await table(p)).rows), KAS);
      assert.deepEqual(p.errors, [], 'a handled load error logs nothing');
    });
    await withPage(targets.url(stack, '?demo=slow'), async (p) => {
      await at(p, 1280, 900, `document.body.innerText.includes('Memuat transaksi…')`);
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal(await p.evalJS(`document.body.innerText.includes('Memuat transaksi…')`), true, 'still loading 1.5s in');
      await p.waitFor(READY, { timeout: 8000 });
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: a destination outside the example says so and leads back`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickText(p, '.fdy-app__sidebar .fdy-nav__item', 'Akun');
      await p.waitFor(`document.body.innerText.includes('Halaman ini bukan bagian dari contoh')`);
      assert.equal(await p.evalJS(`[...document.querySelectorAll('.fdy-app__sidebar .fdy-nav__item')].find((a) => a.getAttribute('aria-current') === 'page')?.textContent.trim()`), 'Akun');
      assert.equal(await vis(p, '#register'), false);
      await clickText(p, 'button, a', 'Kembali ke Buku besar');
      await p.waitFor(READY);
      assert.equal(await vis(p, '#register'), true);
      assert.deepEqual(p.errors, []);
    });
  });
}
```

`at()` takes the stack URL as already loaded by `withPage`; `?demo=…` URLs reload with their query intact.
Parity across stacks (spec §10.2) holds by construction: every stack is held to the same `KAS`, `BANK` and summary
constants, which include a negative (`(500.000)`), a zero (`0`) and a grouped amount, so the four stacks print the
same text or the same test fails.

Run `node --test --test-name-pattern="^vanilla" browser/preset-ledger.mjs`. Expected: the smoke tests pass, every
new test fails (no `#summary`).

- [ ] **Step 2: Write `presets/ledger/data.js`**

```js
/* ledger sample data and its loader (spec §4): the one file an app replaces with its API.
 * A classic script, so the page also works opened straight from disk (file://); it defines one global,
 * LedgerData. In memory and deterministic: "today" is a constant and nothing reads the real clock.
 * The query parameter demo=error|slow|empty reaches the load states on purpose; delete it together with
 * the sample data. The Vue and React apps hold the same data in src/ledger/data.ts, Blazor in LedgerData.cs. */
(function () {
  'use strict';

  var TODAY = '2026-12-23';
  var USER = 'Rina';
  var LATENCY_MS = 400;
  var SLOW_MS = 3000;

  var ACCOUNTS = [
    { code: '1-1100', name: 'Kas', normal: 'debit' },
    { code: '1-1200', name: 'Bank', normal: 'debit' },
    { code: '1-1300', name: 'Piutang usaha', normal: 'debit' },
    { code: '2-1100', name: 'Utang usaha', normal: 'credit' },
    { code: '4-1000', name: 'Pendapatan', normal: 'credit' },
    { code: '6-1000', name: 'Beban gaji', normal: 'debit' },
    { code: '6-2000', name: 'Beban sewa', normal: 'debit' },
    { code: '6-3000', name: 'Beban listrik dan air', normal: 'debit' }
  ];
  var PERIODS = [
    { id: '2026-11', label: 'November 2026', open: false },
    { id: '2026-12', label: 'Desember 2026', open: true },
    { id: '2027-01', label: 'Januari 2027', open: true }
  ];
  /* Balances on 1 November 2026, the first day the sample covers, in each account's normal sign. */
  var OPENING = { '1-1100': 20000000, '1-1200': 2000000, '1-1300': 35000000, '2-1100': 18000000,
    '4-1000': 0, '6-1000': 0, '6-2000': 0, '6-3000': 0 };

  function line(account, debit, credit) { return { account: account, debit: debit, credit: credit, note: '' }; }
  function journal(number, date, description, status, lines) {
    return { number: number, date: date, description: description, status: status, lines: lines,
      createdBy: USER, createdAt: date + 'T09:00', postedAt: status === 'draft' ? null : date + 'T16:00',
      reversalOf: null, reversedBy: null, reason: null };
  }

  /* ponytail: module state stands in for the server; every change replaces the array, never edits a journal. */
  var journals = [
    journal('JV-2026-0001', '2026-11-05', 'Penjualan tunai November', 'posted', [line('1-1100', 4500000, 0), line('4-1000', 0, 4500000)]),
    journal('JV-2026-0002', '2026-11-15', 'Sewa kantor November', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
    journal('JV-2026-0003', '2026-11-28', 'Setor kas ke bank', 'posted', [line('1-1200', 10000000, 0), line('1-1100', 0, 10000000)]),
    journal('JV-2026-0004', '2026-12-01', 'Penjualan tunai minggu pertama', 'posted', [line('1-1100', 7250000, 0), line('4-1000', 0, 7250000)]),
    journal('JV-2026-0005', '2026-12-02', 'Tarik tunai untuk kas kecil', 'posted', [line('1-1100', 5000000, 0), line('1-1200', 0, 5000000)]),
    journal('JV-2026-0006', '2026-12-03', 'Sewa kantor Desember', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
    journal('JV-2026-0007', '2026-12-05', 'Pelunasan piutang Toko Maju', 'posted', [line('1-1100', 3200000, 0), line('1-1300', 0, 3200000)]),
    journal('JV-2026-0008', '2026-12-08', 'Pembayaran utang pemasok', 'posted', [line('2-1100', 4750000, 0), line('1-1100', 0, 4750000)]),
    Object.assign(journal('JV-2026-0009', '2026-12-10', 'Penjualan tunai minggu kedua', 'reversed', [line('1-1100', 2900000, 0), line('4-1000', 0, 2900000)]),
      { reversedBy: 'JV-2026-0009-R' }),
    Object.assign(journal('JV-2026-0009-R', '2026-12-11', 'Pembalikan JV-2026-0009', 'posted', [line('4-1000', 2900000, 0), line('1-1100', 0, 2900000)]),
      { reversalOf: 'JV-2026-0009', reason: 'Nominal salah, diganti JV-2026-0010' }),
    journal('JV-2026-0010', '2026-12-11', 'Penjualan tunai minggu kedua, koreksi', 'posted', [line('1-1100', 2950000, 0), line('4-1000', 0, 2950000)]),
    journal('JV-2026-0011', '2026-12-15', 'Gaji karyawan Desember', 'posted', [line('6-1000', 12500000, 0), line('1-1200', 0, 12500000)]),
    journal('JV-2026-0012', '2026-12-18', 'Setor kas ke bank', 'posted', [line('1-1200', 5000000, 0), line('1-1100', 0, 5000000)]),
    journal('JV-2026-0013', '2026-12-20', 'Penjualan tunai minggu ketiga', 'draft', [line('1-1100', 1800000, 0), line('4-1000', 0, 1800000)]),
    journal('JV-2026-0014', '2026-12-22', 'Tagihan listrik dan air', 'draft', [line('6-3000', 850000, 0), line('1-1100', 0, 850000)]),
    journal('JV-2026-0015', '2026-12-23', 'Air minum kantor', 'posted', [line('6-3000', 300000, 0), line('1-1100', 0, 300000)])
  ];

  var demo = new URLSearchParams(location.search).get('demo');
  var failedOnce = false;

  function found(x, what) { if (x === undefined) throw new Error(what); return x; }
  function accountOf(code) { return found(ACCOUNTS.find(function (a) { return a.code === code; }), 'LedgerData: unknown account "' + code + '"'); }
  function periodOf(id) { return found(PERIODS.find(function (p) { return p.id === id; }), 'LedgerData: unknown period "' + id + '"'); }
  function journalOf(number) { return found(journals.find(function (j) { return j.number === number; }), 'LedgerData: no journal "' + number + '"'); }
  function moves(j) { return j.status !== 'draft'; }
  function net(j, code) {
    return j.lines.filter(function (l) { return l.account === code; }).reduce(function (s, l) { return s + l.debit - l.credit; }, 0);
  }
  function openingOf(period, code) {
    var sign = accountOf(code).normal === 'debit' ? 1 : -1;
    return journals.filter(function (j) { return moves(j) && j.date < period + '-01'; })
      .reduce(function (s, j) { return s + sign * net(j, code); }, OPENING[code]);
  }
  function byDateThenNumber(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.number < b.number ? -1 : a.number > b.number ? 1 : 0;
  }
  function wait(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal !== null && signal.aborted) { reject(signal.reason); return; }
      var timer = setTimeout(resolve, ms);
      if (signal !== null) signal.addEventListener('abort', function () { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });
  }
  function checkOpen(date, what) {
    var p = PERIODS.find(function (x) { return x.id === date.slice(0, 7); });
    if (p === undefined || !p.open) throw new Error(what + ': ' + date + ' is not in an open period');
  }
  function nextNumber() {
    var top = journals.reduce(function (m, j) {
      var hit = /^JV-2026-(\d{4})$/.exec(j.number);
      return hit === null ? m : Math.max(m, Number(hit[1]));
    }, 0);
    return 'JV-2026-' + String(top + 1).padStart(4, '0');
  }
  function replace(updated) { journals = journals.map(function (j) { return j.number === updated.number ? updated : j; }); }
  function total(lines, side) { return lines.reduce(function (s, l) { return s + l[side]; }, 0); }

  async function loadRegister(period, account, signal) {
    periodOf(period);
    accountOf(account);
    await wait(demo === 'slow' ? SLOW_MS : LATENCY_MS, signal);
    if (demo === 'error' && !failedOnce) {
      failedOnce = true;
      throw new Error('loadRegister(' + period + ', ' + account + '): the server did not answer (demo=error fails the first load)');
    }
    var rows = demo === 'empty' ? [] : journals
      .filter(function (j) { return j.date.slice(0, 7) === period && j.lines.some(function (l) { return l.account === account; }); })
      .sort(byDateThenNumber);
    return { period: period, account: account, opening: openingOf(period, account), journals: rows };
  }

  async function saveJournal(input) {
    await wait(LATENCY_MS, null);
    checkOpen(input.date, 'saveJournal');
    if (input.number === null) {
      var created = Object.assign(journal(nextNumber(), input.date, input.description, 'draft', input.lines), { createdAt: TODAY + 'T09:00' });
      journals = journals.concat([created]);
      return created;
    }
    var current = journalOf(input.number);
    if (current.status !== 'draft') throw new Error('saveJournal: ' + input.number + ' is ' + current.status + ', only a draft can be edited');
    var updated = Object.assign({}, current, { date: input.date, description: input.description, lines: input.lines });
    replace(updated);
    return updated;
  }

  async function postJournal(number) {
    await wait(LATENCY_MS, null);
    var j = journalOf(number);
    if (j.status !== 'draft') throw new Error('postJournal: ' + number + ' is ' + j.status + ', only a draft can be posted');
    var d = total(j.lines, 'debit');
    var c = total(j.lines, 'credit');
    if (d !== c || d === 0) throw new Error('postJournal: ' + number + ' is not balanced (debit ' + d + ', credit ' + c + ')');
    var posted = Object.assign({}, j, { status: 'posted', postedAt: TODAY + 'T16:00' });
    replace(posted);
    return posted;
  }

  async function deleteJournal(number) {
    await wait(LATENCY_MS, null);
    var j = journalOf(number);
    if (j.status !== 'draft') throw new Error('deleteJournal: ' + number + ' is ' + j.status + ', only a draft can be deleted');
    journals = journals.filter(function (x) { return x.number !== number; });
  }

  async function reverseJournal(number, date, reason) {
    await wait(LATENCY_MS, null);
    var j = journalOf(number);
    if (j.status !== 'posted' || j.reversalOf !== null) {
      throw new Error('reverseJournal: ' + number + ' is ' + j.status + (j.reversalOf !== null ? ' and is itself a reversal' : '') + ', only a posted journal can be reversed');
    }
    if (reason.trim() === '') throw new Error('reverseJournal: ' + number + ' needs a reason');
    checkOpen(date, 'reverseJournal');
    var reversal = Object.assign(journal(number + '-R', date, 'Pembalikan ' + number, 'posted',
      j.lines.map(function (l) { return line(l.account, l.credit, l.debit); })),
      { createdAt: TODAY + 'T09:00', postedAt: TODAY + 'T16:00', reversalOf: number, reason: reason.trim() });
    var original = Object.assign({}, j, { status: 'reversed', reversedBy: reversal.number });
    replace(original);
    journals = journals.concat([reversal]);
    return { original: original, reversal: reversal };
  }

  window.LedgerData = Object.freeze({
    TODAY: TODAY, COMPANY: 'PT Contoh Sejahtera', ACCOUNTS: ACCOUNTS, PERIODS: PERIODS,
    DEFAULT_PERIOD: '2026-12', DEFAULT_ACCOUNT: '1-1100',
    loadRegister: loadRegister, saveJournal: saveJournal, postJournal: postJournal,
    deleteJournal: deleteJournal, reverseJournal: reverseJournal
  });
})();
```

List `presets/ledger/data.js` in `package.json` `files`.

- [ ] **Step 3: Write the rules, inline in the page**

The first inline `<script>` after `data.js` in `index.html` holds the rules as pure functions under one
namespace. They are the same functions, names and messages as `ledger.ts` (Task 8) and `LedgerRules.cs`
(Task 10), and the scenario's fixed figures are what keeps the three equal:

```js
/* ledger rules (spec §5): balances, totals, formats and journal checks. Pure: nothing here reads the page. */
var LedgerRules = (function () {
  'use strict';
  var STATUS_LABEL = { draft: 'Draf', posted: 'Diposting', reversed: 'Dibalik' };
  var BADGE = { draft: 'fdy-badge', posted: 'fdy-badge fdy-badge--success', reversed: 'fdy-badge fdy-badge--warning' };
  var GROUPS = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

  /** -1250000 → "(1.250.000)", 1250000 → "1.250.000", 0 → "0". No symbol: the headers carry "(Rp)". */
  function formatAmount(n) { var s = GROUPS.format(Math.abs(n)); return n < 0 ? '(' + s + ')' : s; }
  /** A cell for one side of a line: empty when that side is zero. */
  function formatSide(n) { return n === 0 ? '' : formatAmount(n); }
  /** "2026-12-03" → "03/12/2026", cut from the ISO text so every stack prints the same thing. */
  function formatDate(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4); }
  /** "2026-12-03T09:00" → "03/12/2026 09:00". */
  function formatDateTime(iso) { return formatDate(iso.slice(0, 10)) + ' ' + iso.slice(11, 16); }
  function moves(j) { return j.status !== 'draft'; }
  function sum(values) { return values.reduce(function (s, v) { return s + v; }, 0); }
  function sideOn(j, code, side) { return sum(j.lines.filter(function (l) { return l.account === code; }).map(function (l) { return l[side]; })); }

  /** The register's rows with the running balance; a draft row's balance is null (rendered "—"). */
  function registerRows(register, account) {
    var sign = account.normal === 'debit' ? 1 : -1;
    var balance = register.opening;
    return register.journals.map(function (j) {
      var debit = sideOn(j, account.code, 'debit');
      var credit = sideOn(j, account.code, 'credit');
      if (!moves(j)) return { journal: j, debit: debit, credit: credit, balance: null };
      balance = balance + sign * (debit - credit);
      return { journal: j, debit: debit, credit: credit, balance: balance };
    });
  }
  /** Opening and closing over the whole period; debit and credit over the moving rows given. */
  function totals(opening, allRows, shownRows) {
    var moving = allRows.filter(function (r) { return r.balance !== null; });
    var shown = shownRows.filter(function (r) { return r.balance !== null; });
    return { opening: opening, closing: moving.length === 0 ? opening : moving[moving.length - 1].balance,
      debit: sum(shown.map(function (r) { return r.debit; })), credit: sum(shown.map(function (r) { return r.credit; })) };
  }
  function filtering(query, statuses) { return query.trim() !== '' || statuses.length > 0; }
  function matches(row, query, statuses) {
    var q = query.trim().toLowerCase();
    var j = row.journal;
    var text = q === '' || j.number.toLowerCase().indexOf(q) !== -1 || j.description.toLowerCase().indexOf(q) !== -1;
    return text && (statuses.length === 0 || statuses.indexOf(j.status) !== -1);
  }
  /** "1.250.000" or "1250000" → 1250000; "" → 0; anything else → null. */
  function parseAmount(text) {
    var t = text.replace(/[.\s]/g, '');
    if (t === '') return 0;
    return /^\d+$/.test(t) ? Number(t) : null;
  }
  /** What is wrong with a journal form, field by field; ok when nothing is. lines: [{ account, debit, credit, note }] as typed. */
  function checkJournal(date, description, lines, periods) {
    var parsed = lines.map(function (l) { return { debit: parseAmount(l.debit), credit: parseAmount(l.credit) }; });
    var lineErrors = lines.map(function (l, i) {
      var p = parsed[i];
      if (p.debit === null || p.credit === null) return 'Nominal hanya angka';
      if ((p.debit > 0) === (p.credit > 0)) return 'Isi debit atau kredit, salah satu saja';
      if (l.account === '') return 'Pilih akun';
      return null;
    });
    var debit = sum(parsed.map(function (p) { return p.debit === null ? 0 : p.debit; }));
    var credit = sum(parsed.map(function (p) { return p.credit === null ? 0 : p.credit; }));
    var period = periods.find(function (x) { return x.id === date.slice(0, 7); });
    var check = {
      lineErrors: lineErrors,
      countError: lines.length < 2 ? 'Jurnal butuh minimal dua baris' : null,
      debit: debit, credit: credit,
      diffError: debit !== credit ? 'Selisih Rp ' + formatAmount(Math.abs(debit - credit)) + ', debit dan kredit harus sama' : null,
      dateError: period === undefined || !period.open ? 'Tanggal harus di periode yang masih terbuka' : null,
      descriptionError: description.trim() === '' ? 'Keterangan wajib diisi' : null
    };
    check.ok = check.lineErrors.every(function (e) { return e === null; }) && check.countError === null
      && check.diffError === null && check.dateError === null && check.descriptionError === null;
    return check;
  }
  /** A checked form as the data module's JournalInput. Throws if the form did not pass checkJournal. */
  function toInput(number, date, description, lines) {
    return { number: number, date: date, description: description.trim(), lines: lines.map(function (l) {
      var d = parseAmount(l.debit);
      var c = parseAmount(l.credit);
      if (d === null || c === null) throw new Error('toInput: unparsed amount on ' + l.account + ' ("' + l.debit + '", "' + l.credit + '")');
      return { account: l.account, debit: d, credit: c, note: l.note.trim() };
    }) };
  }
  /** A journal's lines as form text, for Edit and Salin sebagai baru. */
  function draftsOf(j) {
    return j.lines.map(function (l) { return { account: l.account, debit: l.debit === 0 ? '' : String(l.debit), credit: l.credit === 0 ? '' : String(l.credit), note: l.note }; });
  }
  /** The post confirmation's first detail: "Rp 1.800.000 di 2 akun". */
  function postSummary(lines) {
    var accounts = lines.map(function (l) { return l.account; }).filter(function (a, i, all) { return all.indexOf(a) === i; });
    return 'Rp ' + formatAmount(sum(lines.map(function (l) { return l.debit; }))) + ' di ' + accounts.length + ' akun';
  }

  return { STATUS_LABEL: STATUS_LABEL, BADGE: BADGE, formatAmount: formatAmount, formatSide: formatSide,
    formatDate: formatDate, formatDateTime: formatDateTime, moves: moves, registerRows: registerRows, totals: totals,
    filtering: filtering, matches: matches, parseAmount: parseAmount, checkJournal: checkJournal, toInput: toInput,
    draftsOf: draftsOf, postSummary: postSummary };
})();
```

`postSummary` takes lines (not a journal) so the form can call it before a new journal has a number.

- [ ] **Step 4: Write the screen markup**

Replace the stub's `<body>` with the structure below. Class names are the kit's (each one exists in
`dist/freeday.css` or an enhancer; `test/docs.test.mjs` checks that from Step 6 on). Markup details of each
component (attributes, enhancer hooks, ARIA) come from COMPONENTS.md: App shell, Nav, Page composition,
Filter bar, Date picker (month mode), Choose-from-list, Chip, Description list, Data table, List, States,
Drawer, Menu, Action bar, Bottom navigation.

```
.fdy-app
├─ a.fdy-skip[href=#main]                               "Langsung ke isi"
├─ aside.fdy-app__sidebar
│  ├─ span.fdy-app__brand > .fdy-app__brand-text > .fdy-app__brand-title   "Pembukuan"
│  └─ nav.fdy-nav[aria-label=Menu]  four a.fdy-nav__item: #buku-besar (aria-current=page) #akun #laporan #periode
├─ .fdy-app__content
│  ├─ header.fdy-app__topbar  button.fdy-app__navtoggle[aria-label=Navigasi] + h1.fdy-app__title "Buku besar"
│  └─ main.fdy-app__main#main[tabindex=-1]
│     ├─ .fdy-state#elsewhere[hidden]   __title "Halaman ini bukan bagian dari contoh", __text, __actions > button "Kembali ke Buku besar"
│     └─ .fdy-page#ledger-page
│        ├─ .fdy-page__header
│        │  ├─ .fdy-page__heading  h2.fdy-title-page#register-title "1-1100 Kas" + p.fdy-page__desc#register-period "Desember 2026" + span.fdy-chip "PT Contoh Sejahtera"
│        │  └─ .fdy-page__actions  button.fdy-btn#new-journal "Jurnal baru"
│        ├─ .fdy-filterbar
│        │  ├─ .fdy-field  label "Periode" + #period (data-fdy-datepicker, data-mode=month, min 2026-11, max 2027-01, value 2026-12)
│        │  ├─ .fdy-field  label "Akun" + #account (.fdy-input-group data-fdy-cfl=account-cfl, display "1-1100 Kas")
│        │  ├─ .fdy-field  label "Cari" + input.fdy-input#search[type=search][placeholder="Cari nomor atau keterangan"]
│        │  └─ .fdy-field  span.fdy-label "Status" + .fdy-chips#status-chips[data-fdy-chips][data-label=Status]
│        │       three button.fdy-chip.fdy-chip--filter[aria-pressed=false][data-value=draft|posted|reversed] with .fdy-chip__check
│        ├─ dl.fdy-dl.fdy-dl--grid#summary   four dt/dd pairs, dd[data-total=opening|debit|credit|closing]
│        ├─ p.fdy-text-muted#filter-note[hidden]  "Saldo berjalan disembunyikan selama filter aktif"
│        ├─ .fdy-page__columns
│        │  ├─ .fdy-page__main
│        │  │  ├─ #register-state[hidden]        (the empty / no-match / error .fdy-state is rendered into it)
│        │  │  ├─ .fdy-datatable.fdy-hide-below-md#register > .fdy-table-scroll > table.fdy-table[aria-labelledby=register-title]
│        │  │  │     thead: Tanggal · No. · Keterangan · th.fdy-table__num Debit (Rp) · Kredit (Rp) · Saldo (Rp)[data-col=balance] · Status · th (empty, <span class="fdy-sr-only">Aksi</span> only if that class exists, else nothing)
│        │  │  │     tbody: the initial 12 Kas rows written out (see below), then rendered from state
│        │  │  └─ ul.fdy-list.fdy-hide-above-md#register-list   li > button.fdy-list__row.fdy-list__row--button (main: title "JV-… · dd/MM/yyyy", meta description; aside: amount, balance, status badge)
│        │  └─ aside.fdy-page__aside.fdy-hide-below-lg#detail-pane[aria-labelledby=detail-title]
│        │        └─ section#detail   (moved into the drawer below 1280px)
│        │             ├─ .fdy-state.fdy-state--compact#detail-empty   __text "Pilih transaksi untuk melihat jurnalnya"
│        │             └─ #detail-body[hidden]
│        │                  h3.fdy-title-card#detail-title[tabindex=-1] + span#detail-status (badge from LedgerRules.BADGE)
│        │                  p#detail-desc · dl.fdy-dl.fdy-dl--rows#detail-audit (Tanggal, Dibuat oleh…, Diposting…)
│        │                  ul.fdy-list#detail-lines (title "{code} {name}", meta note, aside "Debit {n}" or "Kredit {n}")
│        │                  dl.fdy-dl.fdy-dl--rows (Total debit, Total kredit) · p#detail-link[hidden] (+ reason line)
│        │                  .fdy-page__actions#detail-actions   buttons[data-action] by status (spec §7.3)
│        └─ .fdy-actionbar#actionbar[hidden]   button.fdy-btn#new-journal-mobile "Jurnal baru"
├─ .fdy-app__backdrop
└─ nav.fdy-bottomnav[aria-label=Menu]   four a.fdy-bottomnav__item (span.fdy-bottomnav__label), same hrefs as the sidebar

dialog.fdy-drawer.fdy-drawer--right#detail-drawer[aria-labelledby=detail-drawer-title]
   └─ .fdy-drawer__header > h2.fdy-drawer__title#detail-drawer-title "Detail jurnal" + button.fdy-drawer__close[aria-label=Tutup][data-close] ; .fdy-drawer__body#detail-drawer-body
   (the typed FdyDrawer renders the same header from title="Detail jurnal" and closeLabel="Tutup")
dialog.fdy-modal.fdy-modal--cfl#account-cfl         eight .fdy-cfl__row (data-code, data-name; cells code, name)
template#row-template · template#list-row-template   one register row each, filled by the script
```

The `<thead>`'s last `<th>` is empty in the scenario's eyes (it compares the first seven headers). Before writing
it, check `dist/freeday.css` for a visually-hidden utility (`grep -o "\.fdy-[a-z-]*sr[a-z-]*\|\.fdy-visually-hidden" dist/freeday.css`); use it for "Aksi" if it exists, else leave the cell empty.

The 12 initial Kas rows are written out in `<tbody>` exactly as the scenario's `KAS` constant reads (dates,
numbers, descriptions, amounts in `td.fdy-table__num`, `—` for a draft balance, status badge, row menu), each
`<tr class="fdy-table__row--activatable" tabindex="0" data-number="JV-…">`. Each row's last cell holds a
`.fdy-menu-wrap` with a trigger (`aria-label="Aksi untuk JV-…"`, text `⋯`) and a `.fdy-menu` whose items carry
`data-key` (the attribute the typed FdyMenu renders from its item keys) with the same values the detail uses (`edit`, `post`, `delete` for a draft; `reverse`, `copy` for
a posted journal that is not a reversal; `copy`, `open-original` for a reversal; `open-reversal` for a reversed one). The script
re-renders the rows from state after every load; the written-out rows are what a reader of the file sees, and the
first load replaces them with the same rows.

- [ ] **Step 5: Write the page script**

The second inline `<script>` (after `freeday.js`) owns the page. State is one object replaced on every change;
render functions read it and write the DOM. Required pieces, each a named function:

| Function | Does |
|---|---|
| `state` | `{ period, account, load: 'idle' | 'loading' | 'error' | 'ready', register: Register | null, query, statuses: string[], current: string | null, view: 'ledger' | 'elsewhere' }` |
| `load()` | aborts the previous load (`AbortController`), sets `load: 'loading'`, calls `LedgerData.loadRegister(state.period, state.account, signal)`, then `ready` with the register or `error`. An `AbortError` from a superseded load is ignored; any other error becomes `error` (never `empty`) and is not logged. |
| `render()` | calls the four below |
| `renderSummary()` | `—` in each figure unless `ready`; otherwise `LedgerRules.totals(opening, allRows, shownRows)` through `formatAmount`; the two middle labels gain ` (terlihat)` while `filtering`; `#filter-note.hidden = !filtering` |
| `renderRegister()` | loading: a `td.fdy-table__state[role=status][colspan=8]` row and one `li.fdy-list__row[role=status]`, both `Memuat transaksi…`; error / empty / no match: the `.fdy-state` of spec §7.2 into `#register-state`, with `#register` and `#register-list` hidden; ready: rows cloned from the templates. While filtering, every cell of the balance column (`th[data-col=balance]` and each row's balance `td`) gets `hidden`. The row whose number is `state.current` gets `aria-current="true"`; no other row carries the attribute. |
| `renderDetail()` | `#detail-empty` when `current` is null; otherwise fills `#detail-body` from the journal and renders its actions (spec §7.3; a reversal journal cannot be reversed: it gets `copy` and `open-original`). The original shows `Dibalik oleh {no}-R` and the `open-reversal` button (`Buka jurnal pembalik`); the reversal shows `Membalik {no}`, `Alasan: {reason}` and the `open-original` button (`Buka jurnal asal`). |
| `placeDetail()` | on `matchMedia('(min-width: 1280px)')` change and at start: moves `#detail` into `#detail-pane` (wide) or `#detail-drawer-body`; closes the drawer when it becomes wide |
| `select(number, opener)` | sets `current`, renders; below 1280px opens the drawer (`showModal()`) and focuses `#detail-title`; remembers `opener` and refocuses it on the drawer's `close` event (re-found by `data-number` if the row was re-rendered) |
| `syncPhone()` | on `matchMedia('(max-width: 720.98px)')`: `#new-journal.hidden = phone`, `#actionbar.hidden = !phone` |
| `route()` | on `hashchange` and at start: `#akun`, `#laporan`, `#periode` show `#elsewhere` and hide `#ledger-page`; empty or `#buku-besar` show the ledger; moves `aria-current="page"` in the sidebar and the bottom nav. "Kembali ke Buku besar" sets `location.hash = '#buku-besar'`. |

Wiring: `fdy-datepicker-change` on `#period` sets `period` and loads; `fdy-cfl-select` on `#account` sets
`account`, retitles `#register-title` (`{code} {name}`), and loads; `input` on `#search` and `fdy-chip-change` on
`#status-chips` re-render without loading; row `click` and `keydown` Enter on a row call `select`; the drawer's
`[data-close]` calls `close()`; `[data-action=retry]` loads again; `[data-action=clear-filters]` empties the
search, sets every chip `aria-pressed="false"` and re-renders. Check the event names and `detail` shapes against
the enhancer sources (`src/freeday-datepicker.js`, `src/freeday-cfl.js`, `src/freeday-chip.js`) before wiring.

Start: `route()`, `syncPhone()`, `placeDetail()`, then `load()`.

- [ ] **Step 6: Add the preset pages to the docs checks**

In `test/docs.test.mjs`:
- `DOCS` (line 60): append the preset pages, found by folder so the next preset joins on its own:

```js
  ...readdirSync(join(root, 'presets'), { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => [`presets/${d.name}/index.html`, classesInHtml]),
```

- the inline-script parse test (line 1100): loop over `['docs/index.html', 'docs/reference-screen.html', ...presetPages]`
  instead of the two names under `docs/` (adjust the `read(join('docs', name))` call to take a repo path).

Run `node tokens/build.mjs && node --test test/docs.test.mjs`. Expected: PASS, and a misspelt class in the page
(try `fdy-dl--grd`) fails it. Revert.

- [ ] **Step 7: Run the read-side scenario**

```bash
node --test --test-name-pattern="^vanilla" browser/preset-ledger.mjs
```

Expected: all vanilla tests pass on both `vanilla` and `vanilla-file`. Mutation-check, one at a time, reverting
each: make `formatAmount` drop the parentheses (Bank test fails); let drafts move the balance (`moves` returns
true; Kas test fails); render the error state as the empty one (states test fails); skip `focus()` on the row
after the drawer closes (phone test fails).

- [ ] **Step 8: Commit**

`feat(presets): the ledger register in vanilla, with its data module and rules`

---

### Task 6: The vanilla screen, write side: journal form, posting, deleting, reversing

Spec §7.3 to §7.7.

**Files:**
- Modify: `presets/ledger/index.html`, `browser/preset-ledger.mjs`

**Interfaces:**
- Consumes: `LedgerData.saveJournal/postJournal/deleteJournal/reverseJournal`, `LedgerRules.checkJournal/toInput/draftsOf/postSummary` (Task 5).
- Produces: `#journal-form`, `#jf-desc`, `#jf-date`, `[data-line]` with `input[data-field=debit|credit|note]` and an
  account CFL group, `#jf-diff`, `#jf-totals`, `#jf-add-line`, `#jf-save-draft`, `#jf-save-post`, `#reverse-form`,
  `#rv-date`, `#rv-reason`, `#rv-save` (spec §9.3).

- [ ] **Step 1: Write the write-side scenario (fails: no form)**

Append to `browser/preset-ledger.mjs`:

```js
/* ---- The write side (plan Task 6) -------------------------------------------------------------- */

const TOAST = (text) => `[...document.querySelectorAll('.fdy-toast')].some((t) => t.textContent.includes(${JSON.stringify(text)}))`;
const OPEN_DIALOG_TEXT = (text) => `[...document.querySelectorAll('dialog[open]')].some((d) => d.textContent.includes(${JSON.stringify(text)}))`;
/** The buttons of the open confirmation (Freeday.confirm marks its dialog data-fdy-confirm) and of the open form dialog. */
const CONFIRM_BUTTONS = 'dialog[data-fdy-confirm][open] button';
const FORM_BUTTONS = 'dialog[open]:not([data-fdy-confirm]) button';
const lineInput = (k, field) => `document.querySelectorAll('#journal-form [data-line]')[${k}].querySelector('input[data-field="${field}"]')`;

/** Type over a field's whole value, as a person selecting it and typing does. */
async function typeOver(p, expr, text, what) {
  const sel = await aim(p, expr, what);
  await p.clickCenter(sel);
  await p.evalJS(`document.querySelector('[data-aim]').select()`);
  await p.insertText(text);
}
const rowOf = async (p, no) => (await table(p)).rows.find((r) => r[1] === no) ?? null;
const closing = async (p) => (await summary(p)).closing;

for (const stack of FULL) {
  const skip = skipFor(stack);

  test(`${stack}: a new journal must balance; a balanced one saves as a draft and leaves the balance alone`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.clickCenter('#new-journal');
      await p.waitFor(VISIBLE('#journal-form'));
      assert.equal(await p.evalJS(`document.querySelectorAll('#journal-form [data-line]').length`), 2, 'a new journal starts with two lines');
      await typeOver(p, `document.querySelector('#jf-desc')`, 'Penjualan tunai minggu keempat', 'description');
      await pickAccount(p, `#journal-form [data-line]:nth-of-type(1)`, '1-1100');
      await typeOver(p, lineInput(0, 'debit'), '550000', 'line 1 debit');
      await pickAccount(p, `#journal-form [data-line]:nth-of-type(2)`, '4-1000');
      await typeOver(p, lineInput(1, 'credit'), '300000', 'line 2 credit');
      await p.clickCenter('#jf-save-draft');
      await p.waitFor(`document.querySelector('#jf-diff').textContent.trim() === 'Selisih Rp 250.000, debit dan kredit harus sama'`);
      assert.equal(await vis(p, '#journal-form'), true, 'an unbalanced journal is not saved');
      assert.equal((await table(p)).rows.length, 12);
      await typeOver(p, lineInput(1, 'credit'), '550000', 'line 2 credit');
      await p.waitFor(`document.querySelector('#jf-diff').textContent.trim() === ''`);
      await p.clickCenter('#jf-save-draft');
      await p.waitFor(`${TOAST('JV-2026-0016 disimpan sebagai draft')} && !${VISIBLE('#journal-form')}`, { timeout: 8000 });
      await p.waitFor(READY);
      assert.deepEqual((await rowOf(p, 'JV-2026-0016')).slice(0, 7), ['23/12/2026', 'JV-2026-0016', 'Penjualan tunai minggu keempat', '550.000', '', '—', 'Draf']);
      assert.equal(await rowCurrent(p, 'JV-2026-0016'), 'true', 'the saved journal is selected');
      assert.equal(await detailTitle(p), 'JV-2026-0016');
      assert.equal(await closing(p), '10.850.000', 'a draft does not move the balance');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: Edit loads the draft, and closing a changed form asks first`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0014');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0014'`);
      await p.clickCenter('#detail [data-action="edit"]');
      await p.waitFor(VISIBLE('#journal-form'));
      assert.equal(await p.evalJS(`document.querySelector('#jf-desc').value`), 'Tagihan listrik dan air');
      assert.equal(await p.evalJS(`${lineInput(0, 'debit')}.value`), '850000');
      await typeOver(p, `document.querySelector('#jf-desc')`, 'Tagihan listrik dan air Desember', 'description');
      await clickText(p, FORM_BUTTONS, 'Batal');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      await clickText(p, CONFIRM_BUTTONS, 'Lanjut mengedit');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Buang perubahan?')} && ${VISIBLE('#journal-form')}`);
      await clickText(p, FORM_BUTTONS, 'Batal');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      await clickText(p, CONFIRM_BUTTONS, 'Buang');
      await p.waitFor(`!${VISIBLE('#journal-form')}`);
      assert.equal((await rowOf(p, 'JV-2026-0014'))[2], 'Tagihan listrik dan air', 'discarding saved nothing');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: Salin sebagai baru, then Simpan & posting asks first and posts on accept`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0015');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
      await p.clickCenter('#detail [data-action="copy"]');
      await p.waitFor(VISIBLE('#journal-form'));
      assert.equal(await p.evalJS(`document.querySelector('#jf-desc').value`), 'Air minum kantor');
      await p.clickCenter('#jf-save-post');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting jurnal baru?'));
      assert.equal(await p.evalJS(OPEN_DIALOG_TEXT('Rp 300.000 di 2 akun')), true);
      await clickText(p, CONFIRM_BUTTONS, 'Batal');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Posting jurnal baru?')}`);
      assert.equal(await vis(p, '#journal-form'), true, 'rejecting leaves the form open');
      assert.equal((await table(p)).rows.length, 12, 'and saves nothing');
      await p.clickCenter('#jf-save-post');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting jurnal baru?'));
      await clickText(p, CONFIRM_BUTTONS, 'Posting jurnal baru');
      await p.waitFor(TOAST('JV-2026-0016 diposting'), { timeout: 8000 });
      await p.waitFor(READY);
      assert.deepEqual((await rowOf(p, 'JV-2026-0016')).slice(0, 7), ['23/12/2026', 'JV-2026-0016', 'Air minum kantor', '', '300.000', '10.550.000', 'Diposting']);
      assert.equal(await closing(p), '10.550.000');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: posting a draft names the consequence, then moves the balance`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      await p.clickCenter('#detail [data-action="post"]');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting JV-2026-0013?'));
      assert.equal(await p.evalJS(OPEN_DIALOG_TEXT('Rp 1.800.000 di 2 akun')), true);
      assert.equal(await p.evalJS(OPEN_DIALOG_TEXT('Setelah diposting, jurnal tidak bisa diedit, hanya dibalik')), true);
      await clickText(p, CONFIRM_BUTTONS, 'Posting JV-2026-0013');
      await p.waitFor(`${TOAST('JV-2026-0013 diposting')} && document.querySelector('#detail-status').textContent.trim() === 'Diposting'`, { timeout: 8000 });
      await p.waitFor(READY);
      assert.deepEqual((await rowOf(p, 'JV-2026-0013')).slice(3, 7), ['1.800.000', '', '12.950.000', 'Diposting']);
      assert.equal((await rowOf(p, 'JV-2026-0015'))[5], '12.650.000');
      assert.equal(await closing(p), '12.650.000');
      assert.equal(await p.evalJS(`document.querySelector('#detail').textContent.includes('Diposting 23/12/2026 16:00')`), true);
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: deleting a draft asks with tone danger, then the row and the detail go`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0014');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0014'`);
      await p.clickCenter('#detail [data-action="delete"]');
      await p.waitFor(OPEN_DIALOG_TEXT('2 baris jurnal ikut terhapus'));
      assert.equal(await p.evalJS(`[...document.querySelectorAll(CONFIRM_BUTTONS)].find((b) => b.textContent.trim() === 'Hapus JV-2026-0014')?.classList.contains('fdy-btn--danger')`), true);
      await clickText(p, CONFIRM_BUTTONS, 'Hapus JV-2026-0014');
      await p.waitFor(TOAST('JV-2026-0014 dihapus'), { timeout: 8000 });
      await p.waitFor(READY);
      assert.equal(await rowOf(p, 'JV-2026-0014'), null);
      assert.equal((await table(p)).rows.length, 11);
      assert.equal(await p.evalJS(`document.querySelector('#detail').textContent.includes('Pilih transaksi untuk melihat jurnalnya')`), true);
      assert.equal(await closing(p), '10.850.000');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: reversing needs a reason, adds the -R journal, and the two link to each other`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0015');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
      await p.clickCenter('#detail [data-action="reverse"]');
      await p.waitFor(VISIBLE('#reverse-form'));
      await p.clickCenter('#rv-save');
      await p.waitFor(`document.querySelector('#rv-reason').getAttribute('aria-invalid') === 'true'`);
      assert.equal(await vis(p, '#reverse-form'), true);
      assert.equal(await rowOf(p, 'JV-2026-0015-R'), null, 'no reason, no reversal');
      await typeOver(p, `document.querySelector('#rv-reason')`, 'Salah akun beban', 'reason');
      await p.clickCenter('#rv-save');
      await p.waitFor(TOAST('JV-2026-0015 dibalik dengan JV-2026-0015-R'), { timeout: 8000 });
      await p.waitFor(READY);
      assert.equal((await rowOf(p, 'JV-2026-0015'))[6], 'Dibalik');
      assert.deepEqual((await rowOf(p, 'JV-2026-0015-R')).slice(0, 7), ['23/12/2026', 'JV-2026-0015-R', 'Pembalikan JV-2026-0015', '300.000', '', '11.150.000', 'Diposting']);
      assert.equal(await closing(p), '11.150.000', 'the closing balance is back where it was before JV-2026-0015 was posted');
      assert.equal(await detailTitle(p), 'JV-2026-0015-R', 'the reversal is selected');
      assert.equal(await p.evalJS(`document.querySelector('#detail').textContent.includes('Alasan: Salah akun beban')`), true);
      assert.equal(await vis(p, '#detail [data-action="reverse"]'), false, 'a reversal cannot be reversed');
      await p.clickCenter('#detail [data-action="open-original"]');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
      await p.waitFor(`document.querySelector('#detail').textContent.includes('Dibalik oleh JV-2026-0015-R')`);
      await p.clickCenter('#detail [data-action="open-reversal"]');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015-R'`);
      assert.equal(await rowCurrent(p, 'JV-2026-0015-R'), 'true');
      assert.deepEqual(p.errors, []);
    });
  });
}
```

`[data-line]:nth-of-type(k)` works when the `[data-line]` elements are the only children of their type in one
container; give the lines their own container (`<div id="jf-lines">`) so they are.

Run the vanilla tests; expected: the six new tests fail.

- [ ] **Step 2: Write the journal form markup**

```
dialog.fdy-modal.fdy-modal--lg#journal-modal[aria-labelledby=jf-title]
└─ form#journal-form[data-fdy-validate][novalidate]
   ├─ .fdy-modal__header   h3.fdy-modal__title#jf-title "Jurnal baru" | "Edit JV-…" ; button.fdy-modal__close[aria-label=Tutup][type=button]
   ├─ .fdy-modal__body
   │  ├─ .fdy-form-grid
   │  │  ├─ .fdy-field  label "Tanggal" + .fdy-datepicker#jf-date (day mode, min 2026-12-01, max 2027-01-31) + p.fdy-help.fdy-help--error#jf-date-msg[hidden]
   │  │  └─ .fdy-field.fdy-field--full  label "Keterangan" + input.fdy-input#jf-desc[required][data-fdy-msg-required="Keterangan wajib diisi"]
   │  ├─ #jf-lines   one [data-line] per line (from template#line-template):
   │  │     account CFL group (data-fdy-cfl=line-cfl, label "Akun"), input.fdy-input[data-field=debit][inputmode=decimal] (label "Debit"),
   │  │     input.fdy-input[data-field=credit][inputmode=decimal] (label "Kredit"), input.fdy-input[data-field=note] (label "Catatan"),
   │  │     button.fdy-btn.fdy-btn--ghost.fdy-btn--sm "Hapus baris", p.fdy-help.fdy-help--error[data-line-msg][hidden]
   │  ├─ button.fdy-btn.fdy-btn--ghost#jf-add-line[type=button] "Tambah baris" ; p.fdy-help.fdy-help--error#jf-count-msg[hidden]
   │  ├─ dl.fdy-dl.fdy-dl--rows#jf-totals   Total debit · Total kredit · Selisih (live)
   │  └─ p.fdy-help.fdy-help--error#jf-diff[role=status]   (the difference message, empty when balanced)
   └─ .fdy-modal__footer   button.fdy-btn.fdy-btn--ghost[type=button] "Batal" ; button.fdy-btn.fdy-btn--neutral#jf-save-draft "Simpan sebagai draft" ; button.fdy-btn#jf-save-post "Simpan & posting"
dialog.fdy-modal.fdy-modal--cfl#line-cfl   the eight accounts as .fdy-cfl__row (shared by every line's group)
dialog.fdy-modal.fdy-modal--sm#reverse-modal[aria-labelledby=rv-title]
└─ form#reverse-form[data-fdy-validate][novalidate]
   ├─ header: h3.fdy-modal__title#rv-title "Balik JV-…" + close
   ├─ body: .fdy-field "Tanggal pembalikan" .fdy-datepicker#rv-date (min 2026-12-01, max 2027-01-31, default TODAY) ;
   │        .fdy-field "Alasan" textarea.fdy-textarea#rv-reason[required][data-fdy-msg-required="Alasan wajib diisi"]
   └─ footer: "Batal" ; button.fdy-btn#rv-save "Balik jurnal"
```

Each line's labels are real `<label for>` (ids per line, `jf-l{n}-debit` and so on), and its message is tied with
`aria-describedby`; a line with an error gets `aria-invalid="true"` on the field it names. Amount inputs are
`.fdy-input` with `inputmode="decimal"`, never `type="number"`.

- [ ] **Step 3: Write the form and action behaviour**

| Function | Does |
|---|---|
| `openJournalForm(mode, journal)` | `mode` is `new` (date `TODAY`, two empty lines, title `Jurnal baru`), `edit` (the draft's date, description and `draftsOf` lines, title `Edit {no}`) or `copy` (description and `draftsOf` lines, date `TODAY`, number null, title `Jurnal baru`). Remembers the form's starting text to tell later whether it changed. `showModal()`; focus `#jf-desc`. |
| `readForm()` | `{ number, date, description, lines: [{ account, debit, credit, note }] }` as typed |
| `renderChecks(check)` | live on every `input` and account pick: `#jf-totals` figures, `#jf-diff` text (`check.diffError` or empty), each line's message and `aria-invalid`; date message |
| `saveForm(post)` | is called by two buttons, each passing its own literal: `#jf-save-draft` → `saveDraft()`, `#jf-save-post` → `saveAndPost()`; write two functions, not one with a flag. Both: run `checkJournal`; when not ok, show the messages and focus the first invalid field. `saveAndPost()` first asks the post confirmation (`{no}` is the number, or `jurnal baru` for a new one; details `postSummary(lines)` and the fixed sentence); rejected → return with the form open. Then: the pressed button `disabled` with a `.fdy-spinner.fdy-spinner--sm` inside until done; `saveJournal(toInput(...))`, then `postJournal(number)` for save-and-post; close the form; toast (`{no} disimpan sebagai draft` or `{no} diposting`, `variant: 'success'`); `current` = the number; `load()`; after it lands, scroll the row into view. |
| `closeForm()` | "Batal", ×, and Escape (the dialog's `cancel` event, `preventDefault()` first): unchanged → close; changed → `Freeday.confirm({ title: 'Buang perubahan?', acceptText: 'Buang', rejectText: 'Lanjut mengedit' })`, close only on accept |
| `postCurrent()` | `[data-action=post]`: the confirmation of spec §7.5 with `{no}` and `postSummary(journal.lines)`; on accept `postJournal`, toast `{no} diposting`, `load()` |
| `deleteCurrent()` | `[data-action=delete]`: `Freeday.confirm({ tone: 'danger', title: 'Hapus {no}?', details: ['{n} baris jurnal ikut terhapus'], acceptText: 'Hapus {no}', rejectText: 'Batal' })`; on accept `deleteJournal`, `current` = null, toast `{no} dihapus`, `load()` |
| `openReverseForm()` / `saveReverse()` | `[data-action=reverse]` opens `#reverse-modal` (title `Balik {no}`, date `TODAY`, empty reason). Save: let `data-fdy-validate` refuse an empty reason (it sets `aria-invalid` and the message); otherwise `reverseJournal(no, date, reason)`, toast `{no} dibalik dengan {no}-R`, `current` = the reversal's number, `load()` |
| `[data-action=open-reversal]` / `[data-action=open-original]` | `select(journal.reversedBy)` / `select(journal.reversalOf)` |
| `[data-action=new]` (empty state), `#new-journal`, `#new-journal-mobile` | `openJournalForm('new', null)` |
| row menu item `[data-key]` | `select` the row, then run the same function as the detail button |

`Freeday.confirm` returns a promise of a boolean (`dist/freeday.d.ts`). `Freeday.toast({ variant, message })`.
How `data-fdy-validate` reports and how to ask it to validate without a native submit is in COMPONENTS.md
"Form validation"; use its API, and read `form._fdyForm` after init (`FreedayForm.init` returns the API only the
first time it runs on a form).

A failure from a data call (the sample module throws only on a programming error) shows
`Freeday.toast({ variant: 'danger', message })` with the error's message and leaves the form open. It is not
swallowed: the scenario's `p.errors` would not see a toast, so also `console.error` it. This is the one place the
page logs an error, and only for a real defect.

- [ ] **Step 4: Run the whole vanilla scenario**

```bash
node --test --test-name-pattern="^vanilla" browser/preset-ledger.mjs
node --test test/docs.test.mjs test/presets.test.mjs
```

Expected: all pass. Mutation-check, reverting each: let `saveDraft` skip `checkJournal` (the balance test
fails); post without the confirmation (posting test fails); remove `data-fdy-validate` from `#reverse-form`
(reverse test fails on `aria-invalid`).

Check one thing by eye while the page is open in a headful Chrome (`CHROME_HEADFUL=1`): the `.fdy-spinner--sm`
inside the solid primary `Simpan & posting` button. If it barely shows, write that down for Task 11's NEXT-UP
row (spec §14 lists it as "checked while building"); do not restyle it in the preset.

- [ ] **Step 5: Commit**

`feat(presets): the ledger's journal form, posting, deleting and reversing in vanilla`

---

### Task 7: The demo bar, and the checks that keep demo code out of copies

Spec §8, §10.1 item 9, §10.2 "Vanilla only".

**Files:**
- Create: `presets/demo-bar.js`
- Modify: `presets/ledger/index.html`, `package.json` (`files`), `browser/preset-ledger.mjs`, `test/presets.test.mjs`

**Interfaces:**
- Consumes: `asCopied` behaviour of the repo server (Task 4, `?as-copied`).
- Produces: `presets/demo-bar.js`, loaded by every preset page right after `link[data-identity]`.

- [ ] **Step 1: Write the vanilla-only scenario (fails: no bar)**

Append to `browser/preset-ledger.mjs`:

```js
/* ---- Vanilla only: the demo bar, and the page as an app holds it after copying (plan Task 7) ---- */

import { readFileSync } from 'node:fs';
```

Move that import to the top of the file with the others (imports stay at the top), then append:

```js
const TOKENS = readFileSync(new URL('../dist/freeday.tokens.css', import.meta.url), 'utf8');
const kitDefault = (token) => {
  const m = new RegExp(`${token}:\\s*([^;]+);`).exec(TOKENS);
  if (m === null) throw new Error(`no ${token} in dist/freeday.tokens.css`);
  return m[1].trim();
};
const LOOK = `(() => { const s = getComputedStyle(document.documentElement); const d = document.documentElement.dataset;
  return { primary: d.primary, neutral: d.neutral, density: d.density, radius: s.getPropertyValue('--radius-md').trim(),
    shadow: s.getPropertyValue('--shadow-1').trim(), identity: !!document.querySelector('link[data-identity]') }; })()`;

for (const stack of ['vanilla', 'vanilla-file']) {
  const skip = skipFor(stack);

  test(`${stack}: identity off shows the kit's defaults at every width, and density stays comfortable`, { skip }, async () => {
    await withPage(targets.url(stack, '?identity=off'), async (p) => {
      const want = { primary: 'azure', neutral: 'slate', density: 'comfortable', radius: kitDefault('--radius-md'), shadow: kitDefault('--shadow-1'), identity: false };
      await at(p, 1280, 900, READY);
      assert.deepEqual(await json(p, LOOK), want, 'at 1280px');
      await p.setViewport(390, 844);
      await p.waitFor(`window.matchMedia('(max-width: 720.98px)').matches`);
      assert.deepEqual(await json(p, LOOK), want, 'after crossing 721px');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: the demo bar switches the theme in place and the state by reload`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      assert.equal(await vis(p, '[data-demo]'), true, 'the bar is shown, marked data-demo');
      await clickText(p, '[data-demo] button', 'Gelap');
      await p.waitFor(`document.documentElement.dataset.theme === 'dark'`);
      await clickText(p, '[data-demo] button', 'Kosong');
      await p.waitFor(`new URLSearchParams(location.search).get('demo') === 'empty'`, { timeout: 10000 });
      await p.waitFor(`document.querySelector('#register-state')?.textContent.includes('Belum ada transaksi di Desember 2026')`, { timeout: 10000 });
      assert.equal(await p.evalJS(`[...document.querySelectorAll('[data-demo] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).includes('Kosong')`), true,
        'the bar shows which parameters are active');
      assert.deepEqual(p.errors, []);
    });
  });
}

test('vanilla: the page as an app holds it after copying loads clean and still works', { skip: skipFor('vanilla') }, async () => {
  await withPage(targets.url('vanilla', '?as-copied'), async (p) => {
    for (const [w, h] of [[1280, 900], [390, 844]]) {
      await at(p, w, h, READY);
      assert.equal(await p.evalJS(`document.querySelector('[data-demo]') === null`), true, 'no demo bar');
      assert.equal(await p.evalJS(`[...document.scripts].some((s) => s.src.includes('demo-bar'))`), false, 'no demo script');
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      assert.deepEqual(p.errors, [], `errors at ${w}px`);
    }
  });
});
```

Run; expected: the three demo tests and the copy test fail (no bar; the copy test fails on the hook line the
page does not have yet only if the bar is required elsewhere; record what fails).

- [ ] **Step 2: Write `presets/demo-bar.js`**

```js
/* Freeday presets: the demo bar (docs/superpowers/specs/2026-12-23-preset-ledger-design.md §8).
 * Shared by every preset page and never copied into an app: when copying a preset, drop this script's tag and
 * the page's one line marked "demo: delete when copying". Loaded in <head> right after the identity link, so
 * identity=off is in place before the page's own code runs.
 *   identity=off   reloads without the identity: link[data-identity] removed, the kit's default axes restored
 *   theme          light / dark / the OS, set in place, no reload
 *   demo           empty / slow / error, by reload, so the page's real load and render path draws each state */
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var root = document.documentElement;

  if (params.get('identity') === 'off') {
    var link = document.querySelector('link[data-identity]');
    if (link === null) throw new Error('demo-bar.js: identity=off needs a <link data-identity> before this script, and the page has none');
    link.remove();
    root.setAttribute('data-primary', 'azure');
    root.setAttribute('data-neutral', 'slate');
    root.setAttribute('data-density', 'comfortable');
    root.setAttribute('data-demo-identity', 'off');
  }

  /** The same page with one query parameter set, or dropped when `value` is null. */
  function urlWith(key, value) {
    var next = new URLSearchParams(location.search);
    if (value === null) next.delete(key);
    else next.set(key, value);
    var q = next.toString();
    return location.pathname + (q === '' ? '' : '?' + q) + location.hash;
  }
  function reloadWith(key, value) { location.assign(urlWith(key, value)); }
  function setTheme(value) {
    if (value === null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', value);
  }

  var GROUPS = [
    { label: 'Identitas', pick: function (v) { reloadWith('identity', v); }, now: function () { return params.get('identity'); },
      options: [['Aktif', null], ['Mati', 'off']] },
    { label: 'Tema', pick: setTheme, now: function () { return root.getAttribute('data-theme'); },
      options: [['Ikuti sistem', null], ['Terang', 'light'], ['Gelap', 'dark']] },
    { label: 'Keadaan', pick: function (v) { reloadWith('demo', v); }, now: function () { return params.get('demo'); },
      options: [['Ideal', null], ['Kosong', 'empty'], ['Lambat', 'slow'], ['Galat', 'error']] }
  ];

  function chip(group, option) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'fdy-chip fdy-chip--choice';
    b.textContent = option[0];
    b.setAttribute('aria-pressed', String(group.now() === option[1]));
    b.addEventListener('click', function () {
      group.pick(option[1]);
      var row = b.parentElement;
      for (var i = 0; i < row.children.length; i++) row.children[i].setAttribute('aria-pressed', String(row.children[i] === b));
    });
    return b;
  }

  function build() {
    var bar = document.createElement('section');
    bar.className = 'fdy-alert fdy-alert--info';
    bar.setAttribute('data-demo', '');
    bar.setAttribute('aria-label', 'Demo');
    var note = document.createElement('p');
    note.textContent = 'Demo: bagian ini tidak ikut disalin ke aplikasi.';
    bar.appendChild(note);
    GROUPS.forEach(function (group) {
      var row = document.createElement('div');
      row.className = 'fdy-chips';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', group.label);
      group.options.forEach(function (option) { row.appendChild(chip(group, option)); });
      bar.appendChild(row);
    });
    document.body.insertBefore(bar, document.body.firstChild);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
```

Before relying on `.fdy-alert` holding a paragraph and chip rows, open COMPONENTS.md "Alert" and use its parts
(`__title`, `__body` or whatever it documents) if the bar looks wrong. Keep the bar inside the kit's classes.

- [ ] **Step 3: Load it, and add the one hook line**

In `presets/ledger/index.html`, right after the identity link:

```html
  <script src="../demo-bar.js"></script>
```

and in the density script, first line of `apply()`:

```js
      if (document.documentElement.dataset.demoIdentity === 'off') return; // demo: delete when copying
```

List `presets/demo-bar.js` in `package.json` `files`.

- [ ] **Step 4: The containment check**

Append to `test/presets.test.mjs`:

```js
/* ---- 9. Demo stays in the demo ----------------------------------------------------------------- */

/** The data modules: the one file per stack allowed to read the demo parameter. */
const DATA_MODULE = /(^|\/)(data\.(js|ts)|[A-Z][A-Za-z]*Data\.cs)$/;
/** The source files of an example app: what an adopter would copy. Build output and installs excluded. */
const appSources = (app) => [
  ...readdirSync(join(root, app)).filter((f) => f.endsWith('.html')).map((f) => `${app}/${f}`),
  ...['src', 'Pages'].filter((d) => existsSync(join(root, app, d))).flatMap((d) => filesUnder(`${app}/${d}`)),
  ...(existsSync(join(root, app, 'wwwroot')) ? filesUnder(`${app}/wwwroot`).filter((f) => !f.includes('/wwwroot/freeday/')) : []),
].filter((f) => /\.(html|css|js|ts|tsx|vue|razor|cs)$/.test(f) && !DATA_MODULE.test(f));

test('demo code stays in demo-bar.js: preset pages carry only the marked lines, example apps none', () => {
  const marked = (l) => l.includes('data-demo') || l.includes('demo-bar.js') || l.includes('// demo: delete when copying');
  const offenders = [];
  for (const name of PRESETS) {
    for (const f of filesUnder(`presets/${name}`).filter((x) => /\.(html|css|js)$/.test(x) && !DATA_MODULE.test(x))) {
      read(f).split('\n').forEach((l, i) => { if (/demo/i.test(l) && !marked(l)) offenders.push(`${f}:${i + 1}`); });
    }
  }
  for (const app of Object.values(APPS)) {
    for (const f of appSources(app)) {
      read(f).split('\n').forEach((l, i) => { if (/demo/i.test(l)) offenders.push(`${f}:${i + 1}`); });
    }
  }
  assert.deepEqual(offenders, []);
  assert.equal(PRESETS.every((n) => read(`presets/${n}/index.html`).split('\n').filter((l) => l.includes('// demo: delete when copying')).length <= 1), true,
    'at most one marked hook line per page');
});
```

Run `node --test test/presets.test.mjs`. Mutation-check: add `// demo helper` to a comment in the page (fails);
add a second marked line (fails). Revert.

- [ ] **Step 5: Run the vanilla scenario and commit**

```bash
node --test --test-name-pattern="^vanilla" browser/preset-ledger.mjs
node --test
```

Expected: all pass. Mutation-check the copy test: make the page's own script read `LedgerDemo` (any global only
the bar defines); the `?as-copied` test fails with a ReferenceError in `p.errors`. Revert.

`feat(presets): the demo bar, and checks that keep demo code out of what an app copies`


---

### Task 8: The Vue screen

Spec §9.1, §9.2, §9.3. The Vue screen renders the DOM contract the scenario reads, from typed wrappers; it joins
`FULL` when every scenario test passes on it.

**Files:**
- Create: `examples/vue-presets/src/ledger/{data.ts, ledger.ts, LedgerDetail.vue, JournalForm.vue, ReverseForm.vue}`
- Modify: `examples/vue-presets/src/ledger/Ledger.vue` (the stub becomes the screen), `browser/preset-ledger.mjs` (`FULL`)

**Interfaces:**
- Consumes: `FdyTable` `currentKey` (Task 1), `FdyAppShell` `bottomnav` slot (Task 2), `PHONE`, `WIDE`, `useMedia`
  (Task 4); the data shapes and rule names of Task 5.
- Produces: `src/ledger/data.ts` and `src/ledger/ledger.ts`, byte-identical in the React app (Task 9; the copies
  check of Task 4 compares every framework-free `.ts` in the two folders).

- [ ] **Step 1: Add `vue` to `FULL` and see the scenario fail**

In `browser/preset-ledger.mjs`: `const FULL = ['vanilla', 'vanilla-file', 'vue'];`

```bash
node --test --test-name-pattern="^vue" browser/preset-ledger.mjs
```

Expected: the smoke test passes, every scenario test fails (no `#summary`).

- [ ] **Step 2: Write `src/ledger/data.ts`**

The same data, loader and mutations as `presets/ledger/data.js`, typed, as an ES module. Same numbers, same
error messages, same latency.

```ts
/* ledger sample data and its loader (spec §4): the one file an app replaces with its API.
 * In memory and deterministic: "today" is a constant and nothing reads the real clock.
 * The query parameter demo=error|slow|empty reaches the load states on purpose; delete it together with
 * the sample data. Same data as presets/ledger/data.js and Pages/Ledger/LedgerData.cs. */

export type JournalStatus = 'draft' | 'posted' | 'reversed';
export interface Account { code: string; name: string; normal: 'debit' | 'credit' }
export interface Period { id: string; label: string; open: boolean }
export interface Line { account: string; debit: number; credit: number; note: string }
export interface Journal {
  number: string; date: string; description: string; status: JournalStatus; lines: Line[];
  createdBy: string; createdAt: string; postedAt: string | null;
  reversalOf: string | null; reversedBy: string | null; reason: string | null;
}
export interface Register { period: string; account: string; opening: number; journals: Journal[] }
export interface JournalInput { number: string | null; date: string; description: string; lines: Line[] }
export interface ReversalResult { original: Journal; reversal: Journal }

export const TODAY: string = '2026-12-23';
export const COMPANY: string = 'PT Contoh Sejahtera';
export const DEFAULT_PERIOD: string = '2026-12';
export const DEFAULT_ACCOUNT: string = '1-1100';
const USER: string = 'Rina';
const LATENCY_MS: number = 400;
const SLOW_MS: number = 3000;

export const ACCOUNTS: readonly Account[] = [
  { code: '1-1100', name: 'Kas', normal: 'debit' },
  { code: '1-1200', name: 'Bank', normal: 'debit' },
  { code: '1-1300', name: 'Piutang usaha', normal: 'debit' },
  { code: '2-1100', name: 'Utang usaha', normal: 'credit' },
  { code: '4-1000', name: 'Pendapatan', normal: 'credit' },
  { code: '6-1000', name: 'Beban gaji', normal: 'debit' },
  { code: '6-2000', name: 'Beban sewa', normal: 'debit' },
  { code: '6-3000', name: 'Beban listrik dan air', normal: 'debit' },
];
export const PERIODS: readonly Period[] = [
  { id: '2026-11', label: 'November 2026', open: false },
  { id: '2026-12', label: 'Desember 2026', open: true },
  { id: '2027-01', label: 'Januari 2027', open: true },
];
/* Balances on 1 November 2026, the first day the sample covers, in each account's normal sign. */
const OPENING: Readonly<Record<string, number>> = {
  '1-1100': 20000000, '1-1200': 2000000, '1-1300': 35000000, '2-1100': 18000000,
  '4-1000': 0, '6-1000': 0, '6-2000': 0, '6-3000': 0,
};

function line(account: string, debit: number, credit: number): Line { return { account, debit, credit, note: '' }; }
function journal(number: string, date: string, description: string, status: JournalStatus, lines: Line[]): Journal {
  return { number, date, description, status, lines, createdBy: USER, createdAt: `${date}T09:00`,
    postedAt: status === 'draft' ? null : `${date}T16:00`, reversalOf: null, reversedBy: null, reason: null };
}

/* ponytail: module state stands in for the server; every change replaces the array, never edits a journal. */
let journals: readonly Journal[] = [
  journal('JV-2026-0001', '2026-11-05', 'Penjualan tunai November', 'posted', [line('1-1100', 4500000, 0), line('4-1000', 0, 4500000)]),
  journal('JV-2026-0002', '2026-11-15', 'Sewa kantor November', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
  journal('JV-2026-0003', '2026-11-28', 'Setor kas ke bank', 'posted', [line('1-1200', 10000000, 0), line('1-1100', 0, 10000000)]),
  journal('JV-2026-0004', '2026-12-01', 'Penjualan tunai minggu pertama', 'posted', [line('1-1100', 7250000, 0), line('4-1000', 0, 7250000)]),
  journal('JV-2026-0005', '2026-12-02', 'Tarik tunai untuk kas kecil', 'posted', [line('1-1100', 5000000, 0), line('1-1200', 0, 5000000)]),
  journal('JV-2026-0006', '2026-12-03', 'Sewa kantor Desember', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
  journal('JV-2026-0007', '2026-12-05', 'Pelunasan piutang Toko Maju', 'posted', [line('1-1100', 3200000, 0), line('1-1300', 0, 3200000)]),
  journal('JV-2026-0008', '2026-12-08', 'Pembayaran utang pemasok', 'posted', [line('2-1100', 4750000, 0), line('1-1100', 0, 4750000)]),
  { ...journal('JV-2026-0009', '2026-12-10', 'Penjualan tunai minggu kedua', 'reversed', [line('1-1100', 2900000, 0), line('4-1000', 0, 2900000)]),
    reversedBy: 'JV-2026-0009-R' },
  { ...journal('JV-2026-0009-R', '2026-12-11', 'Pembalikan JV-2026-0009', 'posted', [line('4-1000', 2900000, 0), line('1-1100', 0, 2900000)]),
    reversalOf: 'JV-2026-0009', reason: 'Nominal salah, diganti JV-2026-0010' },
  journal('JV-2026-0010', '2026-12-11', 'Penjualan tunai minggu kedua, koreksi', 'posted', [line('1-1100', 2950000, 0), line('4-1000', 0, 2950000)]),
  journal('JV-2026-0011', '2026-12-15', 'Gaji karyawan Desember', 'posted', [line('6-1000', 12500000, 0), line('1-1200', 0, 12500000)]),
  journal('JV-2026-0012', '2026-12-18', 'Setor kas ke bank', 'posted', [line('1-1200', 5000000, 0), line('1-1100', 0, 5000000)]),
  journal('JV-2026-0013', '2026-12-20', 'Penjualan tunai minggu ketiga', 'draft', [line('1-1100', 1800000, 0), line('4-1000', 0, 1800000)]),
  journal('JV-2026-0014', '2026-12-22', 'Tagihan listrik dan air', 'draft', [line('6-3000', 850000, 0), line('1-1100', 0, 850000)]),
  journal('JV-2026-0015', '2026-12-23', 'Air minum kantor', 'posted', [line('6-3000', 300000, 0), line('1-1100', 0, 300000)]),
];

const demo: string | null = new URLSearchParams(location.search).get('demo');
let failedOnce: boolean = false;

function found<T>(x: T | undefined, what: string): T { if (x === undefined) throw new Error(what); return x; }
function accountOf(code: string): Account { return found(ACCOUNTS.find((a) => a.code === code), `LedgerData: unknown account "${code}"`); }
function periodOf(id: string): Period { return found(PERIODS.find((p) => p.id === id), `LedgerData: unknown period "${id}"`); }
function journalOf(number: string): Journal { return found(journals.find((j) => j.number === number), `LedgerData: no journal "${number}"`); }
function moves(j: Journal): boolean { return j.status !== 'draft'; }
function net(j: Journal, code: string): number {
  return j.lines.filter((l) => l.account === code).reduce((s: number, l: Line) => s + l.debit - l.credit, 0);
}
function openingOf(period: string, code: string): number {
  const sign: number = accountOf(code).normal === 'debit' ? 1 : -1;
  return journals.filter((j) => moves(j) && j.date < `${period}-01`).reduce((s: number, j: Journal) => s + sign * net(j, code), OPENING[code]);
}
function byDateThenNumber(a: Journal, b: Journal): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.number < b.number ? -1 : a.number > b.number ? 1 : 0;
}
function wait(ms: number, signal: AbortSignal | null): Promise<void> {
  return new Promise((resolve: () => void, reject: (reason: unknown) => void): void => {
    if (signal !== null && signal.aborted) { reject(signal.reason); return; }
    const timer: ReturnType<typeof setTimeout> = setTimeout(resolve, ms);
    if (signal !== null) signal.addEventListener('abort', (): void => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}
function checkOpen(date: string, what: string): void {
  const p: Period | undefined = PERIODS.find((x) => x.id === date.slice(0, 7));
  if (p === undefined || !p.open) throw new Error(`${what}: ${date} is not in an open period`);
}
function nextNumber(): string {
  const top: number = journals.reduce((m: number, j: Journal) => {
    const hit: RegExpExecArray | null = /^JV-2026-(\d{4})$/.exec(j.number);
    return hit === null ? m : Math.max(m, Number(hit[1]));
  }, 0);
  return `JV-2026-${String(top + 1).padStart(4, '0')}`;
}
function replace(updated: Journal): void { journals = journals.map((j) => (j.number === updated.number ? updated : j)); }
function total(lines: readonly Line[], side: 'debit' | 'credit'): number { return lines.reduce((s: number, l: Line) => s + l[side], 0); }

export async function loadRegister(period: string, account: string, signal: AbortSignal): Promise<Register> {
  periodOf(period);
  accountOf(account);
  await wait(demo === 'slow' ? SLOW_MS : LATENCY_MS, signal);
  if (demo === 'error' && !failedOnce) {
    failedOnce = true;
    throw new Error(`loadRegister(${period}, ${account}): the server did not answer (demo=error fails the first load)`);
  }
  const rows: Journal[] = demo === 'empty' ? [] : journals
    .filter((j) => j.date.slice(0, 7) === period && j.lines.some((l) => l.account === account))
    .sort(byDateThenNumber);
  return { period, account, opening: openingOf(period, account), journals: rows };
}

export async function saveJournal(input: JournalInput): Promise<Journal> {
  await wait(LATENCY_MS, null);
  checkOpen(input.date, 'saveJournal');
  if (input.number === null) {
    const created: Journal = { ...journal(nextNumber(), input.date, input.description, 'draft', input.lines), createdAt: `${TODAY}T09:00` };
    journals = [...journals, created];
    return created;
  }
  const current: Journal = journalOf(input.number);
  if (current.status !== 'draft') throw new Error(`saveJournal: ${input.number} is ${current.status}, only a draft can be edited`);
  const updated: Journal = { ...current, date: input.date, description: input.description, lines: input.lines };
  replace(updated);
  return updated;
}

export async function postJournal(number: string): Promise<Journal> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'draft') throw new Error(`postJournal: ${number} is ${j.status}, only a draft can be posted`);
  const d: number = total(j.lines, 'debit');
  const c: number = total(j.lines, 'credit');
  if (d !== c || d === 0) throw new Error(`postJournal: ${number} is not balanced (debit ${d}, credit ${c})`);
  const posted: Journal = { ...j, status: 'posted', postedAt: `${TODAY}T16:00` };
  replace(posted);
  return posted;
}

export async function deleteJournal(number: string): Promise<void> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'draft') throw new Error(`deleteJournal: ${number} is ${j.status}, only a draft can be deleted`);
  journals = journals.filter((x) => x.number !== number);
}

export async function reverseJournal(number: string, date: string, reason: string): Promise<ReversalResult> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'posted' || j.reversalOf !== null) {
    throw new Error(`reverseJournal: ${number} is ${j.status}${j.reversalOf !== null ? ' and is itself a reversal' : ''}, only a posted journal can be reversed`);
  }
  if (reason.trim() === '') throw new Error(`reverseJournal: ${number} needs a reason`);
  checkOpen(date, 'reverseJournal');
  const reversal: Journal = {
    ...journal(`${number}-R`, date, `Pembalikan ${number}`, 'posted', j.lines.map((l) => line(l.account, l.credit, l.debit))),
    createdAt: `${TODAY}T09:00`, postedAt: `${TODAY}T16:00`, reversalOf: number, reason: reason.trim(),
  };
  const original: Journal = { ...j, status: 'reversed', reversedBy: reversal.number };
  replace(original);
  journals = [...journals, reversal];
  return { original, reversal };
}
```

- [ ] **Step 3: Write `src/ledger/ledger.ts`**

The rules of Task 5 Step 3, typed. Same names, same messages, same results.

```ts
/* ledger rules (spec §5): balances, totals, formats and journal checks. Pure: nothing here reads the page.
 * Same functions as the vanilla page's LedgerRules and Pages/Ledger/LedgerRules.cs. */
import type { Account, Journal, JournalInput, JournalStatus, Line, Period, Register } from './data';

export interface RegisterRow { journal: Journal; debit: number; credit: number; balance: number | null }
export interface Totals { opening: number; debit: number; credit: number; closing: number }
/** A journal line as typed in the form: amounts are text until checked. */
export interface LineDraft { account: string; debit: string; credit: string; note: string }
export interface JournalCheck {
  lineErrors: Array<string | null>; countError: string | null; debit: number; credit: number;
  diffError: string | null; dateError: string | null; descriptionError: string | null; ok: boolean;
}

export const STATUS_LABEL: Readonly<Record<JournalStatus, string>> = { draft: 'Draf', posted: 'Diposting', reversed: 'Dibalik' };
export const BADGE: Readonly<Record<JournalStatus, string>> = {
  draft: 'fdy-badge', posted: 'fdy-badge fdy-badge--success', reversed: 'fdy-badge fdy-badge--warning',
};
const GROUPS: Intl.NumberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** -1250000 → "(1.250.000)", 1250000 → "1.250.000", 0 → "0". No symbol: the headers carry "(Rp)". */
export function formatAmount(n: number): string { const s: string = GROUPS.format(Math.abs(n)); return n < 0 ? `(${s})` : s; }
/** A cell for one side of a line: empty when that side is zero. */
export function formatSide(n: number): string { return n === 0 ? '' : formatAmount(n); }
/** "2026-12-03" → "03/12/2026", cut from the ISO text so every stack prints the same thing. */
export function formatDate(iso: string): string { return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`; }
/** "2026-12-03T09:00" → "03/12/2026 09:00". */
export function formatDateTime(iso: string): string { return `${formatDate(iso.slice(0, 10))} ${iso.slice(11, 16)}`; }
export function moves(j: Journal): boolean { return j.status !== 'draft'; }
function sum(values: readonly number[]): number { return values.reduce((s: number, v: number) => s + v, 0); }
function sideOn(j: Journal, code: string, side: 'debit' | 'credit'): number {
  return sum(j.lines.filter((l) => l.account === code).map((l) => l[side]));
}

/** The register's rows with the running balance; a draft row's balance is null (rendered "—"). */
export function registerRows(register: Register, account: Account): RegisterRow[] {
  const sign: number = account.normal === 'debit' ? 1 : -1;
  let balance: number = register.opening;
  return register.journals.map((j: Journal): RegisterRow => {
    const debit: number = sideOn(j, account.code, 'debit');
    const credit: number = sideOn(j, account.code, 'credit');
    if (!moves(j)) return { journal: j, debit, credit, balance: null };
    balance = balance + sign * (debit - credit);
    return { journal: j, debit, credit, balance };
  });
}
/** Opening and closing over the whole period; debit and credit over the moving rows given. */
export function totals(opening: number, allRows: readonly RegisterRow[], shownRows: readonly RegisterRow[]): Totals {
  const moving: RegisterRow[] = allRows.filter((r) => r.balance !== null);
  const shown: RegisterRow[] = shownRows.filter((r) => r.balance !== null);
  const last: number | null = moving.length === 0 ? null : moving[moving.length - 1].balance;
  return { opening, closing: last === null ? opening : last,
    debit: sum(shown.map((r) => r.debit)), credit: sum(shown.map((r) => r.credit)) };
}
export function filtering(query: string, statuses: readonly JournalStatus[]): boolean { return query.trim() !== '' || statuses.length > 0; }
export function matches(row: RegisterRow, query: string, statuses: readonly JournalStatus[]): boolean {
  const q: string = query.trim().toLowerCase();
  const j: Journal = row.journal;
  const text: boolean = q === '' || j.number.toLowerCase().includes(q) || j.description.toLowerCase().includes(q);
  return text && (statuses.length === 0 || statuses.includes(j.status));
}
/** "1.250.000" or "1250000" → 1250000; "" → 0; anything else → null. */
export function parseAmount(text: string): number | null {
  const t: string = text.replace(/[.\s]/g, '');
  if (t === '') return 0;
  return /^\d+$/.test(t) ? Number(t) : null;
}
/** What is wrong with a journal form, field by field; ok when nothing is. */
export function checkJournal(date: string, description: string, lines: readonly LineDraft[], periods: readonly Period[]): JournalCheck {
  const parsed: Array<{ debit: number | null; credit: number | null }> = lines.map((l) => ({ debit: parseAmount(l.debit), credit: parseAmount(l.credit) }));
  const lineErrors: Array<string | null> = lines.map((l: LineDraft, i: number): string | null => {
    const p: { debit: number | null; credit: number | null } = parsed[i];
    if (p.debit === null || p.credit === null) return 'Nominal hanya angka';
    if ((p.debit > 0) === (p.credit > 0)) return 'Isi debit atau kredit, salah satu saja';
    if (l.account === '') return 'Pilih akun';
    return null;
  });
  const debit: number = sum(parsed.map((p) => (p.debit === null ? 0 : p.debit)));
  const credit: number = sum(parsed.map((p) => (p.credit === null ? 0 : p.credit)));
  const period: Period | undefined = periods.find((x) => x.id === date.slice(0, 7));
  const check: Omit<JournalCheck, 'ok'> = {
    lineErrors,
    countError: lines.length < 2 ? 'Jurnal butuh minimal dua baris' : null,
    debit, credit,
    diffError: debit !== credit ? `Selisih Rp ${formatAmount(Math.abs(debit - credit))}, debit dan kredit harus sama` : null,
    dateError: period === undefined || !period.open ? 'Tanggal harus di periode yang masih terbuka' : null,
    descriptionError: description.trim() === '' ? 'Keterangan wajib diisi' : null,
  };
  const ok: boolean = check.lineErrors.every((e) => e === null) && check.countError === null
    && check.diffError === null && check.dateError === null && check.descriptionError === null;
  return { ...check, ok };
}
/** A checked form as the data module's JournalInput. Throws if the form did not pass checkJournal. */
export function toInput(number: string | null, date: string, description: string, lines: readonly LineDraft[]): JournalInput {
  return { number, date, description: description.trim(), lines: lines.map((l: LineDraft): Line => {
    const d: number | null = parseAmount(l.debit);
    const c: number | null = parseAmount(l.credit);
    if (d === null || c === null) throw new Error(`toInput: unparsed amount on ${l.account} ("${l.debit}", "${l.credit}")`);
    return { account: l.account, debit: d, credit: c, note: l.note.trim() };
  }) };
}
/** A journal's lines as form text, for Edit and Salin sebagai baru. */
export function draftsOf(j: Journal): LineDraft[] {
  return j.lines.map((l) => ({ account: l.account, debit: l.debit === 0 ? '' : String(l.debit), credit: l.credit === 0 ? '' : String(l.credit), note: l.note }));
}
/** The post confirmation's first detail: "Rp 1.800.000 di 2 akun". */
export function postSummary(lines: readonly Line[]): string {
  const accounts: string[] = lines.map((l) => l.account).filter((a: string, i: number, all: string[]) => all.indexOf(a) === i);
  return `Rp ${formatAmount(sum(lines.map((l) => l.debit)))} di ${accounts.length} akun`;
}
```

`postSummary` takes checked `Line`s; the form passes `toInput(...).lines` for a journal not yet saved.

- [ ] **Step 4: Write the screen from typed wrappers**

Split by what changes together. Every element id, class and text the scenario reads is the vanilla page's
(Task 5 Step 4, Task 6 Step 2, the strings table in "UI strings").

| File | Holds |
|---|---|
| `Ledger.vue` | the shell (`FdyAppShell` with `title="Buku besar"`, `toggle-label="Navigasi"`, slots `brand`, `nav`, `bottomnav`), hash routing and the `#elsewhere` state, the page header (`#register-title`, `#register-period`, company chip, `#new-journal` while not `phone`), the filter bar, `#summary`, `#filter-note`, `#register-state`, `#register` (wrapping `FdyTable`), `#register-list`, the detail placement, `#actionbar` while `phone` |
| `LedgerDetail.vue` | `section#detail`: `#detail-empty` or `#detail-body` (title, status badge, audit, lines, totals, reversal link, `[data-action]` buttons); props `journal: Journal \| null`, `accounts: readonly Account[]`; emits `action: [name: DetailAction]` |
| `JournalForm.vue` | `FdyModal` (`size="lg"`, title `Jurnal baru` or `Edit {no}`, `close-label="Tutup"`) holding `form#journal-form`, `#jf-date` (`FdyDatepicker`), `#jf-desc`, `#jf-lines` with one `[data-line]` per line (each with its own `FdyCfl`), `#jf-add-line`, `#jf-totals`, `#jf-diff`; the footer slot holds `Batal`, `#jf-save-draft`, `#jf-save-post`. Props `open`, `mode: 'new' \| 'edit' \| 'copy'`, `source: Journal \| null`; emits `saved: [journal: Journal, posted: boolean]` and `close: []` |
| `ReverseForm.vue` | `FdyModal` (`size="sm"`, title `Balik {no}`) holding `form#reverse-form`, `#rv-date`, `#rv-reason`, `#rv-save`; emits `reversed: [result: ReversalResult]`, `close: []` |

`DetailAction` is `'edit' | 'post' | 'delete' | 'reverse' | 'copy' | 'open-reversal' | 'open-original'`, exported from
`LedgerDetail.vue`. The buttons a journal shows (spec §7.3): a draft `edit`, `post`, `delete`; a posted journal
that is not a reversal `reverse`, `copy`; a reversal `copy`, `open-original`; a reversed journal `open-reversal`.

Wrapper by wrapper:

```vue
<!-- Ledger.vue, the parts that bind wrappers (the rest is the vanilla markup in Vue syntax) -->
<div id="period">
  <FdyMonthpicker v-model="period" min="2026-11" max="2027-01" aria-labelledby="lbl-period" />
</div>
<div id="account">
  <FdyCfl :model-value="accountRow" :fetch-page="fetchAccounts" :columns="ACCOUNT_COLUMNS"
    :display="(a: Account) => `${a.code} ${a.name}`" :row-key="(a: Account) => a.code"
    title="Pilih akun" search-placeholder="Cari kode atau nama akun" close-label="Tutup" open-label="Cari akun"
    aria-labelledby="lbl-account" @update:model-value="pickAccount" />
</div>
<div id="register" class="fdy-hide-below-md" v-show="ledgerShown">
  <FdyTable :columns="columns" :rows="shownRows" :row-key="(r: RegisterRow) => r.journal.number"
    :current-key="current ?? undefined" :pager="false" row-activatable :loading="load.status === 'loading'"
    loading-text="Memuat transaksi…" :aria-label="title" @row-activate="(r: RegisterRow) => select(r.journal.number, null)">
    <template #cell-status="{ row }"><span :class="BADGE[row.journal.status]">{{ STATUS_LABEL[row.journal.status] }}</span></template>
    <template #cell-actions="{ row }">
      <FdyMenu :open="menuFor === row.journal.number" :items="menuItems(row.journal)" align="end"
        :trigger-label="`Aksi untuk ${row.journal.number}`" @update:open="(o: boolean) => (menuFor = o ? row.journal.number : null)"
        @select="(key: string) => rowAction(row.journal.number, key)" />
    </template>
  </FdyTable>
</div>
```

- `columns` is computed: `Tanggal`, `No.`, `Keterangan`, `Debit (Rp)` and `Kredit (Rp)` (`align: 'end'`), then
  `Saldo (Rp)` only while not filtering, then `Status`, then `actions` with `labelHidden: true` and label `Aksi`.
  Each `value` returns the cell text from `ledger.ts` (`formatDate`, `formatSide`, `balance === null ? '—' : formatAmount(balance)`).
- `load` is `useLoad((signal: AbortSignal) => loadRegister(period.value, account.value, signal))`, re-run by a
  `watch([period, account], ...)` with `{ immediate: true }`. Read `state.status` before `state.data`
  (`ready`) or `state.error` (`error`), as `useLoad`'s type says. An error renders the error state; it never
  renders the empty state and is never logged.
- The status chips are plain buttons with `:aria-pressed` in a `div.fdy-chips#status-chips[role=group][aria-label=Status]`,
  each `button.fdy-chip.fdy-chip--filter[data-value]` with a `span.fdy-chip__check`. No enhancer: Vue owns the state.
- The detail: `<LedgerDetail>` inside `aside#detail-pane.fdy-page__aside.fdy-hide-below-lg` while `wide`,
  otherwise inside `<FdyDrawer side="right" title="Detail jurnal" close-label="Tutup" :open="drawerOpen" @close="closeDrawer">`.
  `select(number, opener)` sets `current`, and when not `wide` opens the drawer, then on `nextTick` focuses
  `#detail-title`. `closeDrawer()` sets `drawerOpen = false`, then on `nextTick` focuses the row of `current`:
  below 960px the list row `#register-list [data-number="{no}"]`, from 960px the `#register tbody tr` whose
  second cell's text is the number (FdyTable rows are activatable, so they take focus).
- `#register-list` is your own markup: `li > button.fdy-list__row.fdy-list__row--button[data-number]` with
  `:aria-current="current === number ? 'true' : undefined"`, main (title `{no} · {date}`, meta description) and
  aside (side amount, balance, badge).
- Confirmations call `window.Freeday.confirm({ title, details, acceptText, rejectText, tone })` and toasts
  `window.Freeday.toast({ variant: 'success', message })`; both are typed by `import '@cahyo-dimas/freeday'`
  in `main.ts` (the package's `declare global`).
- Routing: `hashchange` listener added in `onMounted`, removed in `onBeforeUnmount`; `view` is `'ledger'` for
  an empty hash or `#buku-besar`, else `'elsewhere'`. The nav items are `a.fdy-nav__item` and
  `a.fdy-bottomnav__item` with `:aria-current="active === key ? 'page' : undefined"`.
- The journal form keeps its typed lines as `LineDraft[]`, checks with `checkJournal` on every input, writes
  `#jf-diff` from `diffError` (empty string when null), sets `aria-invalid` and `aria-describedby` on each
  invalid field, and refuses to save when `!check.ok` (focus the first invalid field). It remembers its
  starting text; closing a changed form (Batal, ×, Escape through `FdyModal`'s `close`) asks
  `Buang perubahan?` first. `Simpan & posting` asks `Posting {no}?` (`{no}` = number, or `jurnal baru` for a
  new or copied journal) with details `[postSummary(input.lines), 'Setelah diposting, jurnal tidak bisa diedit, hanya dibalik']`.
  The pressed button shows `span.fdy-spinner.fdy-spinner--sm` and is `disabled` until the call settles.
- `ReverseForm.vue` refuses an empty reason itself: `aria-invalid="true"` on `#rv-reason`, the message
  `Alasan wajib diisi` in `p.fdy-help.fdy-help--error#rv-reason-msg` tied by `aria-describedby`, focus moves to it.
- A data call that throws (only a programming error with the sample module) shows a danger toast with the
  error's message, leaves the form open, and is rethrown so `p.errors` sees it.

Every `const` and parameter carries its type; no default parameters; comments in English.

- [ ] **Step 5: Typecheck, build, run the scenario**

```bash
cd examples/vue-presets && npm run typecheck && npm run build && cd ../..
node --test test/presets.test.mjs
node --test --test-name-pattern="^vue" browser/preset-ledger.mjs
```

Before the node checks, copy the two framework-free files into the React app, so the copies check (Task 4)
stays green from this commit on:

```bash
cp examples/vue-presets/src/ledger/data.ts examples/vue-presets/src/ledger/ledger.ts examples/react-presets/src/ledger/
```

Expected: typecheck clean, the node checks pass, every `vue` scenario test passes. Mutation-check: drop
`:current-key` (the new-draft test fails on `aria-current`); render the error state as empty (the states test
fails). Revert.

- [ ] **Step 6: Commit**

`feat(presets): the ledger in Vue, from the typed wrappers`

---

### Task 9: The React screen

Same contract, same two framework-free files.

**Files:**
- Create: `examples/react-presets/src/ledger/{LedgerDetail.tsx, JournalForm.tsx, ReverseForm.tsx}` (`data.ts` and `ledger.ts` arrived in Task 8)
- Modify: `examples/react-presets/src/ledger/Ledger.tsx`, `browser/preset-ledger.mjs` (`FULL`)

**Interfaces:**
- Consumes: `data.ts` and `ledger.ts` from Task 8, copied byte for byte; `FdyTable` `currentKey` (Task 1);
  `FdyAppShell` `bottomnav` prop (Task 2); `useMedia` (Task 4, `useSyncExternalStore`).

- [ ] **Step 1: Add `react` to `FULL`, see it fail**

`const FULL = ['vanilla', 'vanilla-file', 'vue', 'react'];` then
`node --test --test-name-pattern="^react" browser/preset-ledger.mjs`. Expected: scenario tests fail.

- [ ] **Step 2: Confirm the framework-free files are the Vue app's**

```bash
cmp examples/vue-presets/src/ledger/data.ts examples/react-presets/src/ledger/data.ts
cmp examples/vue-presets/src/ledger/ledger.ts examples/react-presets/src/ledger/ledger.ts
```

Expected: no output. Edit them only in the Vue app and copy again; the copies check fails otherwise.

- [ ] **Step 3: Write the screen**

The same four files and the same responsibilities as Task 8 Step 4, in React:

| Vue | React |
|---|---|
| `FdyAppShell` slots `brand`, `nav`, `bottomnav` | props `brand`, `nav`, `bottomnav`, `toggleLabel="Navigasi"` |
| `FdyMonthpicker v-model` | `<FdyMonthpicker value={period} onChange={setPeriod} min="2026-11" max="2027-01" />` |
| `FdyCfl @update:model-value` | `<FdyCfl<Account> value={accountRow} onChange={(v) => pickAccount(singleRow(v))} fetchPage={fetchAccounts} columns={ACCOUNT_COLUMNS} display={…} rowKey={…} />` (`singleRow` from `@cahyo-dimas/freeday/react`) |
| `FdyTable` cell slots `#cell-status`, `#cell-actions` | `renderCell={(column, row) => …}` switching on `column.key` |
| `FdyTable :current-key` | `currentKey={current ?? undefined}` |
| `FdyMenu @update:open` / `@select` | `onOpenChange` / `onSelect` |
| `FdyDrawer :open @close` | `open={drawerOpen} onClose={closeDrawer} side="right" title="Detail jurnal" closeLabel="Tutup"` |
| `FdyModal` footer slot | the modal's footer prop or children per `FdyModal`'s props in `adapters/react/components/FdyModal.tsx` |
| `useLoad` + `watch` | `useLoad` from `@cahyo-dimas/freeday/react`, `load()` in a `useEffect` on `[period, account]` |
| `nextTick` focus | `useEffect` after `drawerOpen` turns true, focusing `#detail-title` |

Components are functions with typed props interfaces; hooks only; every value typed.

- [ ] **Step 4: Typecheck, build, run**

```bash
cd examples/react-presets && npm run typecheck && npm run build && cd ../..
node --test --test-name-pattern="^react" browser/preset-ledger.mjs
```

Expected: all `react` scenario tests pass. Mutation-check: drop `currentKey`; the new-draft test fails. Revert.

- [ ] **Step 5: Commit**

`feat(presets): the ledger in React`

---

### Task 10: The Blazor screen

**Files:**
- Create: `examples/blazor-presets/Pages/Ledger/{LedgerData.cs, LedgerRules.cs, LedgerDetail.razor, LedgerDetail.razor.cs, JournalForm.razor, JournalForm.razor.cs, ReverseForm.razor, ReverseForm.razor.cs}`
- Modify: `examples/blazor-presets/Pages/Ledger/{Ledger.razor, Ledger.razor.cs}`, `browser/preset-ledger.mjs` (`FULL`)

**Interfaces:**
- Consumes: `FdyTable` `CurrentKey` (Task 1), `FdyAppShell` `BottomNavContent` (Task 2), `ledgerLayout.watch` and
  `OnLayout(phone, wide)` (Task 4).
- Produces: `LedgerData` (instance per page, built from the page URL) and the static `LedgerRules`.

- [ ] **Step 1: Add `blazor` to `FULL`, see it fail**

`const FULL = ['vanilla', 'vanilla-file', 'vue', 'react', 'blazor'];` then
`node --test --test-name-pattern="^blazor" browser/preset-ledger.mjs`. Expected: scenario tests fail.

- [ ] **Step 2: Write `LedgerData.cs`**

```csharp
namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>Whether a journal is a draft, posted, or posted and then reversed.</summary>
public enum JournalStatus { Draft, Posted, Reversed }

public sealed record Account(string Code, string Name, bool DebitNormal);
public sealed record Period(string Id, string Label, bool Open);
public sealed record Line(string Account, long Debit, long Credit, string Note);
public sealed record Journal(
    string Number, string Date, string Description, JournalStatus Status, IReadOnlyList<Line> Lines,
    string CreatedBy, string CreatedAt, string? PostedAt, string? ReversalOf, string? ReversedBy, string? Reason);
public sealed record Register(string Period, string Account, long Opening, IReadOnlyList<Journal> Journals);
public sealed record JournalInput(string? Number, string Date, string Description, IReadOnlyList<Line> Lines);
public sealed record ReversalResult(Journal Original, Journal Reversal);

/// <summary>
/// The ledger sample data and its loader (spec §4): the one file an app replaces with its API. Same data as
/// presets/ledger/data.js. In memory and deterministic; "today" is a constant. The query parameter
/// demo=error|slow|empty reaches the load states on purpose; delete it together with the sample data.
/// </summary>
public sealed class LedgerData
{
    public const string Today = "2026-12-23";
    public const string Company = "PT Contoh Sejahtera";
    public const string DefaultPeriod = "2026-12";
    public const string DefaultAccount = "1-1100";
    private const string User = "Rina";
    private const int LatencyMs = 400;
    private const int SlowMs = 3000;

    public static readonly IReadOnlyList<Account> Accounts = new Account[]
    {
        new("1-1100", "Kas", true), new("1-1200", "Bank", true), new("1-1300", "Piutang usaha", true),
        new("2-1100", "Utang usaha", false), new("4-1000", "Pendapatan", false), new("6-1000", "Beban gaji", true),
        new("6-2000", "Beban sewa", true), new("6-3000", "Beban listrik dan air", true),
    };
    public static readonly IReadOnlyList<Period> Periods = new Period[]
    {
        new("2026-11", "November 2026", false), new("2026-12", "Desember 2026", true), new("2027-01", "Januari 2027", true),
    };
    /// <summary>Balances on 1 November 2026, the first day the sample covers, in each account's normal sign.</summary>
    private static readonly IReadOnlyDictionary<string, long> Opening = new Dictionary<string, long>
    {
        ["1-1100"] = 20000000, ["1-1200"] = 2000000, ["1-1300"] = 35000000, ["2-1100"] = 18000000,
        ["4-1000"] = 0, ["6-1000"] = 0, ["6-2000"] = 0, ["6-3000"] = 0,
    };

    private readonly string? _demo;
    private bool _failedOnce;
    // ponytail: instance state stands in for the server; every change replaces the list, never edits a journal.
    private IReadOnlyList<Journal> _journals = Seed();

    /// <summary>Reads the demo parameter from the page address once.</summary>
    public LedgerData(Uri page)
    {
        _demo = DemoOf(page.Query);
    }

    private static string? DemoOf(string query)
    {
        foreach (string pair in query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            string[] kv = pair.Split('=', 2);
            if (kv[0] == "demo") return kv.Length == 2 ? Uri.UnescapeDataString(kv[1]) : string.Empty;
        }
        return null;
    }

    private static Line L(string account, long debit, long credit) => new(account, debit, credit, string.Empty);
    private static Journal J(string number, string date, string description, JournalStatus status, params Line[] lines) =>
        new(number, date, description, status, lines, User, date + "T09:00",
            status == JournalStatus.Draft ? null : date + "T16:00", null, null, null);

    private static IReadOnlyList<Journal> Seed() => new[]
    {
        J("JV-2026-0001", "2026-11-05", "Penjualan tunai November", JournalStatus.Posted, L("1-1100", 4500000, 0), L("4-1000", 0, 4500000)),
        J("JV-2026-0002", "2026-11-15", "Sewa kantor November", JournalStatus.Posted, L("6-2000", 6000000, 0), L("1-1100", 0, 6000000)),
        J("JV-2026-0003", "2026-11-28", "Setor kas ke bank", JournalStatus.Posted, L("1-1200", 10000000, 0), L("1-1100", 0, 10000000)),
        J("JV-2026-0004", "2026-12-01", "Penjualan tunai minggu pertama", JournalStatus.Posted, L("1-1100", 7250000, 0), L("4-1000", 0, 7250000)),
        J("JV-2026-0005", "2026-12-02", "Tarik tunai untuk kas kecil", JournalStatus.Posted, L("1-1100", 5000000, 0), L("1-1200", 0, 5000000)),
        J("JV-2026-0006", "2026-12-03", "Sewa kantor Desember", JournalStatus.Posted, L("6-2000", 6000000, 0), L("1-1100", 0, 6000000)),
        J("JV-2026-0007", "2026-12-05", "Pelunasan piutang Toko Maju", JournalStatus.Posted, L("1-1100", 3200000, 0), L("1-1300", 0, 3200000)),
        J("JV-2026-0008", "2026-12-08", "Pembayaran utang pemasok", JournalStatus.Posted, L("2-1100", 4750000, 0), L("1-1100", 0, 4750000)),
        J("JV-2026-0009", "2026-12-10", "Penjualan tunai minggu kedua", JournalStatus.Reversed, L("1-1100", 2900000, 0), L("4-1000", 0, 2900000))
            with { ReversedBy = "JV-2026-0009-R" },
        J("JV-2026-0009-R", "2026-12-11", "Pembalikan JV-2026-0009", JournalStatus.Posted, L("4-1000", 2900000, 0), L("1-1100", 0, 2900000))
            with { ReversalOf = "JV-2026-0009", Reason = "Nominal salah, diganti JV-2026-0010" },
        J("JV-2026-0010", "2026-12-11", "Penjualan tunai minggu kedua, koreksi", JournalStatus.Posted, L("1-1100", 2950000, 0), L("4-1000", 0, 2950000)),
        J("JV-2026-0011", "2026-12-15", "Gaji karyawan Desember", JournalStatus.Posted, L("6-1000", 12500000, 0), L("1-1200", 0, 12500000)),
        J("JV-2026-0012", "2026-12-18", "Setor kas ke bank", JournalStatus.Posted, L("1-1200", 5000000, 0), L("1-1100", 0, 5000000)),
        J("JV-2026-0013", "2026-12-20", "Penjualan tunai minggu ketiga", JournalStatus.Draft, L("1-1100", 1800000, 0), L("4-1000", 0, 1800000)),
        J("JV-2026-0014", "2026-12-22", "Tagihan listrik dan air", JournalStatus.Draft, L("6-3000", 850000, 0), L("1-1100", 0, 850000)),
        J("JV-2026-0015", "2026-12-23", "Air minum kantor", JournalStatus.Posted, L("6-3000", 300000, 0), L("1-1100", 0, 300000)),
    };

    public static Account AccountOf(string code) =>
        Accounts.FirstOrDefault(a => a.Code == code) ?? throw new ArgumentException($"LedgerData: unknown account \"{code}\"", nameof(code));
    public static Period PeriodOf(string id) =>
        Periods.FirstOrDefault(p => p.Id == id) ?? throw new ArgumentException($"LedgerData: unknown period \"{id}\"", nameof(id));
    private Journal JournalOf(string number) =>
        _journals.FirstOrDefault(j => j.Number == number) ?? throw new InvalidOperationException($"LedgerData: no journal \"{number}\"");

    private static bool Moves(Journal j) => j.Status != JournalStatus.Draft;
    private static long Net(Journal j, string code) => j.Lines.Where(l => l.Account == code).Sum(l => l.Debit - l.Credit);
    private long OpeningOf(string period, string code)
    {
        long sign = AccountOf(code).DebitNormal ? 1 : -1;
        string start = period + "-01";
        return _journals.Where(j => Moves(j) && string.CompareOrdinal(j.Date, start) < 0).Aggregate(Opening[code], (s, j) => s + sign * Net(j, code));
    }
    private static void CheckOpen(string date, string what)
    {
        Period? p = Periods.FirstOrDefault(x => x.Id == date[..7]);
        if (p is null || !p.Open) throw new InvalidOperationException($"{what}: {date} is not in an open period");
    }
    private string NextNumber()
    {
        int top = _journals
            .Select(j => System.Text.RegularExpressions.Regex.Match(j.Number, @"^JV-2026-(\d{4})$"))
            .Where(m => m.Success).Select(m => int.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture))
            .DefaultIfEmpty(0).Max();
        return $"JV-2026-{top + 1:D4}";
    }
    private void Replace(Journal updated) => _journals = _journals.Select(j => j.Number == updated.Number ? updated : j).ToList();

    public async Task<Register> LoadRegisterAsync(string period, string account, CancellationToken token)
    {
        PeriodOf(period);
        AccountOf(account);
        await Task.Delay(_demo == "slow" ? SlowMs : LatencyMs, token);
        if (_demo == "error" && !_failedOnce)
        {
            _failedOnce = true;
            throw new HttpRequestException($"LoadRegisterAsync({period}, {account}): the server did not answer (demo=error fails the first load)");
        }
        IReadOnlyList<Journal> rows = _demo == "empty" ? Array.Empty<Journal>() : _journals
            .Where(j => j.Date[..7] == period && j.Lines.Any(l => l.Account == account))
            .OrderBy(j => j.Date, StringComparer.Ordinal).ThenBy(j => j.Number, StringComparer.Ordinal).ToList();
        return new Register(period, account, OpeningOf(period, account), rows);
    }

    public async Task<Journal> SaveJournalAsync(JournalInput input)
    {
        await Task.Delay(LatencyMs);
        CheckOpen(input.Date, "SaveJournalAsync");
        if (input.Number is null)
        {
            Journal created = J(NextNumber(), input.Date, input.Description, JournalStatus.Draft, input.Lines.ToArray()) with { CreatedAt = Today + "T09:00" };
            _journals = _journals.Append(created).ToList();
            return created;
        }
        Journal current = JournalOf(input.Number);
        if (current.Status != JournalStatus.Draft) throw new InvalidOperationException($"SaveJournalAsync: {input.Number} is {current.Status}, only a draft can be edited");
        Journal updated = current with { Date = input.Date, Description = input.Description, Lines = input.Lines };
        Replace(updated);
        return updated;
    }

    public async Task<Journal> PostJournalAsync(string number)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Draft) throw new InvalidOperationException($"PostJournalAsync: {number} is {j.Status}, only a draft can be posted");
        long d = j.Lines.Sum(l => l.Debit);
        long c = j.Lines.Sum(l => l.Credit);
        if (d != c || d == 0) throw new InvalidOperationException($"PostJournalAsync: {number} is not balanced (debit {d}, credit {c})");
        Journal posted = j with { Status = JournalStatus.Posted, PostedAt = Today + "T16:00" };
        Replace(posted);
        return posted;
    }

    public async Task DeleteJournalAsync(string number)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Draft) throw new InvalidOperationException($"DeleteJournalAsync: {number} is {j.Status}, only a draft can be deleted");
        _journals = _journals.Where(x => x.Number != number).ToList();
    }

    public async Task<ReversalResult> ReverseJournalAsync(string number, string date, string reason)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Posted || j.ReversalOf is not null)
            throw new InvalidOperationException($"ReverseJournalAsync: {number} is {j.Status}{(j.ReversalOf is not null ? " and is itself a reversal" : "")}, only a posted journal can be reversed");
        if (string.IsNullOrWhiteSpace(reason)) throw new ArgumentException($"ReverseJournalAsync: {number} needs a reason", nameof(reason));
        CheckOpen(date, "ReverseJournalAsync");
        Journal reversal = J(number + "-R", date, "Pembalikan " + number, JournalStatus.Posted,
                j.Lines.Select(l => L(l.Account, l.Credit, l.Debit)).ToArray())
            with { CreatedAt = Today + "T09:00", PostedAt = Today + "T16:00", ReversalOf = number, Reason = reason.Trim() };
        Journal original = j with { Status = JournalStatus.Reversed, ReversedBy = reversal.Number };
        Replace(original);
        _journals = _journals.Append(reversal).ToList();
        return new ReversalResult(original, reversal);
    }
}
```

`Ledger.razor.cs` builds it once: `private LedgerData _data = default!;` and in `OnInitialized`
`_data = new LedgerData(new Uri(Nav.Uri));` (`[Inject] NavigationManager Nav`).

- [ ] **Step 3: Write `LedgerRules.cs`**

```csharp
using System.Globalization;

namespace FreedayBlazorPresets.Pages.Ledger;

public sealed record RegisterRow(Journal Journal, long Debit, long Credit, long? Balance);
public sealed record Totals(long Opening, long Debit, long Credit, long Closing);
/// <summary>A journal line as typed in the form: amounts are text until checked.</summary>
public sealed record LineDraft(string Account, string Debit, string Credit, string Note);
public sealed record JournalCheck(
    IReadOnlyList<string?> LineErrors, string? CountError, long Debit, long Credit,
    string? DiffError, string? DateError, string? DescriptionError)
{
    public bool Ok => LineErrors.All(e => e is null) && CountError is null && DiffError is null && DateError is null && DescriptionError is null;
}

/// <summary>Ledger rules (spec §5), the same functions as the vanilla page's LedgerRules and ledger.ts. Pure.</summary>
public static class LedgerRules
{
    private static readonly NumberFormatInfo Groups = new() { NumberGroupSeparator = ".", NumberGroupSizes = new[] { 3 } };

    public static string StatusLabel(JournalStatus s) => s switch
    {
        JournalStatus.Draft => "Draf", JournalStatus.Posted => "Diposting", JournalStatus.Reversed => "Dibalik",
        _ => throw new ArgumentOutOfRangeException(nameof(s), s, "unknown journal status"),
    };
    public static string Badge(JournalStatus s) => s switch
    {
        JournalStatus.Draft => "fdy-badge", JournalStatus.Posted => "fdy-badge fdy-badge--success",
        JournalStatus.Reversed => "fdy-badge fdy-badge--warning",
        _ => throw new ArgumentOutOfRangeException(nameof(s), s, "unknown journal status"),
    };
    /// <summary>-1250000 → "(1.250.000)", 1250000 → "1.250.000", 0 → "0".</summary>
    public static string FormatAmount(long n)
    {
        string s = Math.Abs(n).ToString("#,0", Groups);
        return n < 0 ? $"({s})" : s;
    }
    public static string FormatSide(long n) => n == 0 ? string.Empty : FormatAmount(n);
    /// <summary>"2026-12-03" → "03/12/2026", cut from the ISO text so every stack prints the same thing.</summary>
    public static string FormatDate(string iso) => $"{iso[8..10]}/{iso[5..7]}/{iso[..4]}";
    public static string FormatDateTime(string iso) => $"{FormatDate(iso[..10])} {iso[11..16]}";
    public static bool Moves(Journal j) => j.Status != JournalStatus.Draft;
    private static long SideOn(Journal j, string code, bool debit) => j.Lines.Where(l => l.Account == code).Sum(l => debit ? l.Debit : l.Credit);

    public static IReadOnlyList<RegisterRow> RegisterRows(Register register, Account account)
    {
        long sign = account.DebitNormal ? 1 : -1;
        long balance = register.Opening;
        List<RegisterRow> rows = new();
        foreach (Journal j in register.Journals)
        {
            long d = SideOn(j, account.Code, true);
            long c = SideOn(j, account.Code, false);
            if (!Moves(j)) { rows.Add(new RegisterRow(j, d, c, null)); continue; }
            balance += sign * (d - c);
            rows.Add(new RegisterRow(j, d, c, balance));
        }
        return rows;
    }
    public static Totals TotalsOf(long opening, IReadOnlyList<RegisterRow> all, IReadOnlyList<RegisterRow> shown)
    {
        long? last = all.LastOrDefault(r => r.Balance is not null)?.Balance;
        List<RegisterRow> moving = shown.Where(r => r.Balance is not null).ToList();
        return new Totals(opening, moving.Sum(r => r.Debit), moving.Sum(r => r.Credit), last ?? opening);
    }
    public static bool Filtering(string query, IReadOnlyCollection<JournalStatus> statuses) => query.Trim() != string.Empty || statuses.Count > 0;
    public static bool Matches(RegisterRow row, string query, IReadOnlyCollection<JournalStatus> statuses)
    {
        string q = query.Trim();
        Journal j = row.Journal;
        bool text = q == string.Empty || j.Number.Contains(q, StringComparison.OrdinalIgnoreCase) || j.Description.Contains(q, StringComparison.OrdinalIgnoreCase);
        return text && (statuses.Count == 0 || statuses.Contains(j.Status));
    }
    /// <summary>"1.250.000" or "1250000" → 1250000; "" → 0; anything else → null.</summary>
    public static long? ParseAmount(string text)
    {
        string t = new(text.Where(ch => ch != '.' && !char.IsWhiteSpace(ch)).ToArray());
        if (t == string.Empty) return 0;
        return t.All(char.IsAsciiDigit) && long.TryParse(t, NumberStyles.None, CultureInfo.InvariantCulture, out long v) ? v : null;
    }
    public static JournalCheck CheckJournal(string date, string description, IReadOnlyList<LineDraft> lines, IReadOnlyList<Period> periods)
    {
        List<(long? D, long? C)> parsed = lines.Select(l => (ParseAmount(l.Debit), ParseAmount(l.Credit))).ToList();
        List<string?> lineErrors = lines.Select((l, i) =>
        {
            (long? d, long? c) = parsed[i];
            if (d is null || c is null) return "Nominal hanya angka";
            if ((d > 0) == (c > 0)) return "Isi debit atau kredit, salah satu saja";
            if (l.Account == string.Empty) return "Pilih akun";
            return (string?)null;
        }).ToList();
        long debit = parsed.Sum(p => p.D ?? 0);
        long credit = parsed.Sum(p => p.C ?? 0);
        Period? period = date.Length >= 7 ? periods.FirstOrDefault(x => x.Id == date[..7]) : null;
        return new JournalCheck(
            lineErrors,
            lines.Count < 2 ? "Jurnal butuh minimal dua baris" : null,
            debit, credit,
            debit != credit ? $"Selisih Rp {FormatAmount(Math.Abs(debit - credit))}, debit dan kredit harus sama" : null,
            period is null || !period.Open ? "Tanggal harus di periode yang masih terbuka" : null,
            description.Trim() == string.Empty ? "Keterangan wajib diisi" : null);
    }
    /// <summary>A checked form as the data class's JournalInput. Throws if the form did not pass CheckJournal.</summary>
    public static JournalInput ToInput(string? number, string date, string description, IReadOnlyList<LineDraft> lines) =>
        new(number, date, description.Trim(), lines.Select(l =>
        {
            long? d = ParseAmount(l.Debit);
            long? c = ParseAmount(l.Credit);
            if (d is null || c is null) throw new FormatException($"ToInput: unparsed amount on {l.Account} (\"{l.Debit}\", \"{l.Credit}\")");
            return new Line(l.Account, d.Value, c.Value, l.Note.Trim());
        }).ToList());
    public static IReadOnlyList<LineDraft> DraftsOf(Journal j) =>
        j.Lines.Select(l => new LineDraft(l.Account,
            l.Debit == 0 ? string.Empty : l.Debit.ToString(CultureInfo.InvariantCulture),
            l.Credit == 0 ? string.Empty : l.Credit.ToString(CultureInfo.InvariantCulture), l.Note)).ToList();
    /// <summary>The post confirmation's first detail: "Rp 1.800.000 di 2 akun".</summary>
    public static string PostSummary(IReadOnlyList<Line> lines) =>
        $"Rp {FormatAmount(lines.Sum(l => l.Debit))} di {lines.Select(l => l.Account).Distinct().Count()} akun";
}
```

`ParseAmount`'s `long.TryParse` guards an overflowing digit string, which the JS `Number()` reads as a large
float; both stacks reject or accept the same inputs the scenario uses.

- [ ] **Step 4: Write the screen**

The same split as Task 8 (`Ledger`, `LedgerDetail`, `JournalForm`, `ReverseForm`), each `.razor` with its
`.razor.cs` code-behind. Wrapper by wrapper:

| Vue (Task 8) | Blazor |
|---|---|
| `FdyAppShell` slots | `<FdyAppShell Title="Buku besar" ToggleLabel="Navigasi">` with `BrandContent`, `NavContent`, `ChildContent`, `BottomNavContent` |
| `FdyMonthpicker v-model` | `<div id="period"><FdyMonthpicker Value="@_period" ValueChanged="OnPeriodAsync" Min="2026-11" Max="2027-01" /></div>` |
| `FdyCfl` | `<div id="account"><FdyCfl TRow="Account" Value="@_accountRow" ValueChanged="OnAccountAsync" LoadPage="LoadAccountsAsync" Columns="AccountColumns" Display="@(a => $"{a.Code} {a.Name}")" RowKey="@(a => a.Code)" Title="Pilih akun" CloseLabel="Tutup" OpenLabel="Cari akun" /></div>` with `AccountColumns = { new CflColumn<Account>("Kode", a => a.Code), new CflColumn<Account>("Nama", a => a.Name) }` |
| `FdyTable` | `<FdyTable TRow="RegisterRow" Columns="_columns" Rows="_shownRows" RowKey="@(r => r.Journal.Number)" CurrentKey="@_current" Pager="false" RowActivatable="true" RowActivate="OnRowAsync" Loading="@(_load == LoadStatus.Loading)" LoadingText="Memuat transaksi…" AriaLabel="@_title" />`; status and actions cells through `FdyTableColumn.Cell` (`RenderFragment<RegisterRow>`) |
| `FdyMenu` | `<FdyMenu Items="MenuItems(row.Journal)" Open="@(_menuFor == row.Journal.Number)" OpenChanged="…" OnSelect="…" Align="end" TriggerLabel="@($"Aksi untuk {row.Journal.Number}")" />` |
| `FdyDrawer` | `<FdyDrawer Open="@_drawerOpen" OnClose="CloseDrawerAsync" Side="right" Title="Detail jurnal" CloseLabel="Tutup">` |
| `FdyModal` | `<FdyModal Open="…" OnClose="…" Size="lg" Title="…" CloseLabel="Tutup">` with `ChildContent` and `FooterContent` |
| `useLoad` | `enum LoadStatus { Loading, Error, Ready }`, a `CancellationTokenSource` per load (cancel and dispose the previous one), `OperationCanceledException` from a superseded load ignored, `HttpRequestException` becomes `Error` |
| `nextTick` focus | `ElementReference` on `#detail-title` and `await _titleRef.FocusAsync()` in `OnAfterRenderAsync` when a pending-focus flag is set |
| `window.Freeday.confirm` | `await JS.InvokeAsync<bool>("Freeday.confirm", new { title, details, acceptText, rejectText, tone })` |
| `window.Freeday.toast` | `await JS.InvokeVoidAsync("FreedayBlazor.toast", new { variant = "success", message })` |
| `hashchange` | `Nav.LocationChanged` (subscribe in `OnInitialized`, unsubscribe in `DisposeAsync`); the hash is `new Uri(Nav.Uri).Fragment` |

`_columns` is rebuilt when filtering starts or stops (the `Saldo (Rp)` column leaves while filtering).
The register list (`#register-list`) is markup in `Ledger.razor`, as in the vanilla page. Status chips are buttons
with `aria-pressed="@(on ? "true" : "false")"`.

No `catch` swallows: the only caught exceptions are `OperationCanceledException` from a superseded load and the
sample's `HttpRequestException` (shown as the error state). A mutation that throws shows a danger toast with the
message and rethrows.

- [ ] **Step 5: Build, run**

```bash
dotnet build examples/blazor-presets -warnaserror
node --test test/presets.test.mjs
node --test --test-name-pattern="^blazor" browser/preset-ledger.mjs
```

Expected: build clean; containment check passes (`LedgerData.cs` is the one file that names `demo`); every
`blazor` scenario test passes. If the hash links reload the page or do not raise `LocationChanged`, use
`@onclick` with `Nav.NavigateTo("#akun")` on the nav anchors and keep `href` for the reader; record which in the
commit message. Mutation-check: render `—` for every balance (`FormatAmount` unused): the register test fails. Revert.

- [ ] **Step 6: Commit**

`feat(presets): the ledger in Blazor`

---

### Task 11: The format's documents, the completeness check, and the spec's refinements

Spec §2.3, §11, §12, §15, §10.1 item 7.

**Files:**
- Create: `presets/README.md`, `presets/ledger/README.md`
- Modify: `USAGE.md` (§0), `docs/agent-onboarding.md`, `README.md`, `README.id.md`, `docs/index.html`, `NEXT-UP.md`,
  `package.json` (`files`), `test/presets.test.mjs`, `docs/superpowers/specs/2026-12-23-preset-ledger-design.md`

- [ ] **Step 1: The completeness check (red first)**

Append to `test/presets.test.mjs`:

```js
/* ---- 7. Every preset is complete in every place it must be ------------------------------------- */

const pascal = (name) => name.replace(/(^|-)([a-z])/g, (_m, _d, c) => c.toUpperCase());

test('every preset has its files in all four stacks, its scenario in test:browser, and its README row', () => {
  const pkg = JSON.parse(read('package.json'));
  const index = read('presets/README.md');
  const missing = [];
  const need = (path) => { if (!existsSync(join(root, path))) missing.push(path); };
  need('presets/README.md');
  need('presets/demo-bar.js');
  for (const name of PRESETS) {
    for (const f of ['index.html', 'identity.css', 'DESIGN.md', 'README.md', 'data.js']) need(`presets/${name}/${f}`);
    for (const app of [APPS.vue, APPS.react]) {
      need(`${app}/${name}.html`);
      for (const f of ['identity.css', 'data.ts', `${name}.ts`]) need(`${app}/src/${name}/${f}`);
    }
    need(`${APPS.blazor}/wwwroot/${name}.html`);
    need(`${APPS.blazor}/wwwroot/${name}/identity.css`);
    need(`${APPS.blazor}/Pages/${pascal(name)}/${pascal(name)}.razor`);
    need(`browser/preset-${name}.mjs`);
    if (!pkg.scripts['test:browser'].includes(`browser/preset-${name}.mjs`)) missing.push(`test:browser lacks browser/preset-${name}.mjs`);
    if (!index.includes(`| \`${name}\` |`)) missing.push(`presets/README.md has no row for ${name}`);
  }
  const scenarios = readdirSync(join(root, 'browser')).filter((f) => /^preset-.+\.mjs$/.test(f) && f !== 'preset-targets.mjs');
  for (const f of scenarios) if (!PRESETS.includes(f.slice('preset-'.length, -'.mjs'.length))) missing.push(`browser/${f} has no preset`);
  assert.deepEqual(missing, []);
});
```

The rules module is named after the preset (`ledger.ts` for `ledger`); a later preset's rules file follows the
same rule. Run `node --test test/presets.test.mjs`. Expected: FAIL, the two READMEs are missing.

- [ ] **Step 2: `presets/README.md`, the format**

English, the format of spec §15 for every later preset, and one table:

```markdown
# Identity presets

An identity preset is a complete example screen with its own identity: one `identity.css` (the kit's owned
identity tokens only), the brief it answers (`DESIGN.md`), a vanilla page, and the same screen in Vue, React and
Blazor. Copy one into an app; nothing here is imported from the package at runtime.

| Preset | Screen | Primary | Neutral | Density |
|---|---|---|---|---|
| `ledger` | General ledger register with journal detail | indigo | grey | compact on a desk, touch on a phone |

## What a preset holds
…(the files of spec §2.2, one line each, and where each stack's copy lives)…

## Adopting one
…(spec §11: vanilla, Vue, React, Blazor, each as numbered steps: which files to copy, which `<html>` attributes,
which line to delete — the `demo-bar.js` tag and the one line marked `demo: delete when copying`)…

## Adding a preset
…(spec §15: the folders, the checks that will fail until each piece exists, the scenario file, the README row)…
```

Write the three `…` sections in full from the spec sections named; no placeholder text ships.

- [ ] **Step 3: `presets/ledger/README.md`**

What the screen shows and why (from `DESIGN.md`'s brief, two short paragraphs), the four ways to open it
(vanilla file, `npm run dev` in Vue and React, `dotnet run` in Blazor, each followed by `/ledger.html`), the
demo bar's three groups, and the adoption steps for this preset (which data module to replace with the app's
API: `data.js`, `data.ts`, `LedgerData.cs`). List both READMEs in `package.json` `files`.

- [ ] **Step 4: Pointers from the existing docs**

- `USAGE.md` §0: one paragraph after the identity tokens list: identity presets live in `presets/`, each a
  complete screen to copy, starting with `ledger`.
- `docs/agent-onboarding.md`: the same pointer, phrased for an agent ("before designing a screen's identity,
  check `presets/README.md` for a preset that fits").
- `README.md` and `README.id.md`: one line in the docs list.
- `docs/index.html`: a link to `../presets/ledger/` beside the reference screen link, text `Preset ledger`.
- `NEXT-UP.md`: the B2 row: `ledger` done (unreleased, branch `feat/preset-ledger`); `inbox`, `thread`, `field`
  wait for demand; and the gaps found while building (the spinner inside a solid primary button from Task 6,
  if it was hard to see; anything else recorded in a commit message under Tasks 8 to 10).

- [ ] **Step 5: The spec still says what was built**

The plan's refinements went into the spec with the plan (§7.3 reversal actions, §7.4 `jurnal baru`, §9.3 hooks,
§10.1 check 10). Read §4 to §10 against the branch; where a task changed something on the way (recorded in its
commit message), update the section so the spec states the current behaviour.

- [ ] **Step 6: Humanizer pass and the gate**

Run `/humanizer:humanizer` (embedded mode) over every prose file this task wrote or changed, and over the
prose in `presets/ledger/index.html` and `presets/ledger/DESIGN.md`. Then:

```bash
node tokens/build.mjs && node --test
```

Expected: all pass, the completeness check included. Mutation-check: rename `browser/preset-ledger.mjs` in
`test:browser` (fails); delete the README row (fails). Revert.

- [ ] **Step 7: Commit**

`docs(presets): the preset format, the ledger guide, and pointers from the kit docs`

---

### Task 12: The final gate

No new code. Every check the branch must pass before the owner decides on 4.8.0.

- [ ] **Step 1: Node, types, Blazor**

```bash
node tokens/build.mjs
node --test
npm run typecheck
(cd tools/vue-strict && npm run typecheck)
(cd examples/vue-presets && npm run typecheck && npm run build)
(cd examples/react-presets && npm run typecheck && npm run build)
dotnet build examples/blazor-presets -warnaserror
npm run test:blazor
```

Expected: every command exits 0. `git status` shows only the build outputs that `dist/` commits (if `dist/`
changed, commit it with the change that caused it, never alone).

- [ ] **Step 2: The browser suite, headful, as CI runs it**

```bash
CHROME_HEADFUL=1 npm run test:browser
```

Expected: no failure and no skipped test (CI fails on a skip). Note the run time of `preset-ledger.mjs`; if it
pushes a CI shard past its limit, split the scenario across shards the way `.github/workflows/ci.yml` already
splits the browser files, in this task.

- [ ] **Step 3: What ships**

```bash
npm pack --dry-run --ignore-scripts 2>&1 | grep -E "presets/|total files"
```

Expected: exactly seven preset files (`presets/README.md`, `presets/demo-bar.js`, and
`presets/ledger/{index.html, identity.css, DESIGN.md, README.md, data.js}`), and nothing from `examples/` or
`improvement-notes/`. `git diff main -- package.json` shows those seven `files` entries, the `test:browser`
additions of Tasks 1 and 4, and nothing else.

- [ ] **Step 4: Zero errors by eye**

Open `presets/ledger/index.html` from disk and through the repo server, and each app's `/ledger.html`, in a
headful Chrome with DevTools open, at 1280px and 390px, in light and dark (the demo bar). The console stays
empty. This is the owner's rule ("tidak ada error sama sekali"), and the scenario's `p.errors` covers only the
pages it opens.

- [ ] **Step 5: Hand over**

Report to the owner: the branch, the test totals, the package diff, the gaps recorded in NEXT-UP. Release
4.8.0 (CHANGELOG, version bump across every public reference including Pages, tag, push with
`--follow-tags`) waits for the owner's go-ahead and is not part of this plan.

### Task 13: The modern identity (owner decision 2026-12-25)

The owner reviewed the gate screenshots and replaced the "Kertas kerja" character: the ledger becomes
modern and colourful, so a reader sees that Freeday components take an app's own type, shape, colour
and icons. One identity, no switch. Runs after Task 12's fixes; Task 12's gate is re-run at the end.

**Decisions (owner-approved, verbatim values):**
- **Axes:** `data-primary="violet"`, neutral slate (the default; write `data-neutral="slate"` only if
  the axis accepts it, else drop the attribute), `data-style` stays `soft`, density unchanged
  (compact, touch at `breakpoints.nav`). Violet and slate are already gated by `test/contrast.test.mjs`.
- **Font:** one self-hosted file, Plus Jakarta Sans variable (OFL 1.1, Tokotype), Latin subset, weights
  200 to 800. Files: `presets/ledger/fonts/plus-jakarta-sans.woff2`, `presets/ledger/fonts/OFL.txt`,
  and `presets/ledger/fonts.css` with the one `@font-face` (`font-display: swap`, relative `url()`).
  `identity.css` stays tokens only (the identity contract rejects at-rules); every host page loads
  `fonts.css` before `identity.css`. Source: the `@fontsource-variable/plus-jakarta-sans` package,
  fetched with `npm pack` into its own empty scratchpad directory; copy the Latin `wght-normal`
  woff2 and the package's licence text. No request to a font CDN, anywhere.
- **Type tokens:** `--font-display`, `--font-body` and `--font-mono` all
  `'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif`. Amounts keep `.fdy-mono` for
  `tabular-nums`, so columns still line up. Bigger type is written in the screen with the kit's own
  scale (`var(--text-2xl)` and up); the `--text-*` scale itself is not changed (it sets control
  heights). Headings keep the kit's tracking tokens.
- **Shape:** `--radius-xs` 6px, `-sm` 8px, `-md` 10px, `-lg` 14px, `-xl` 16px. `--radius-full`
  untouched (chips stay pills).
- **Depth** (light; ink `rgba(15,23,42,…)`): `--shadow-1` `0 1px 2px rgba(15,23,42,.06)`;
  `--shadow-2` `0 1px 3px rgba(15,23,42,.08),0 1px 2px rgba(15,23,42,.04)`; `--shadow-3`
  `0 4px 8px -2px rgba(15,23,42,.10),0 2px 4px -2px rgba(15,23,42,.06)`; `--shadow-4`
  `0 16px 32px -8px rgba(15,23,42,.22),0 4px 8px -4px rgba(15,23,42,.08)`; `--shadow-lift` =
  `--shadow-1`; `--shadow-lift-hover` = `--shadow-3`. Dark: the same geometry with `rgba(0,0,0,…)` at
  .5/.5,.4/.6,.4/.7,.5. Never a 1px border plus a blur over 8px on the same element.
- **Motion:** `--dur-fast` 120ms, `--dur-base` 180ms, `--dur-slow` 240ms, `--ease-standard`
  `cubic-bezier(.25,1,.5,1)`. Reduced motion stays the kit's.
- **Icons:** inline SVG from Lucide (ISC licence; keep its notice in one comment per icon file),
  stroke `currentColor`, `aria-hidden="true"`, about ten icons, one icon module per stack (vanilla
  `<template>`s or inline markup, `icons.ts` byte-identical in Vue and React, `LedgerIcons.cs` or a
  component in Blazor). Places: sidebar and bottom nav through the kit's `.fdy-nav__icon` /
  `.fdy-bottomnav__icon` (book-open, list-tree, chart-column, calendar), "Jurnal baru" through
  `.fdy-btn__icon` (plus), the four summary items, and the empty, no-match and error states.
- **Signature, the summary as the ledger equation:** `Saldo awal + Total debit − Total kredit = Saldo
  akhir`. Built from `.fdy-stats` (boxed or plain, whichever reads better at 1280 and 390), each item
  with its icon in an icon chip, the operator (`+`, `−` U+2212, `=`) shown before the label and
  `aria-hidden`, values in `var(--text-2xl)` with `.fdy-mono`. "Saldo akhir" sits on
  `--color-primary-soft` with `--color-primary-strong` value text. Four across from `md`, two by two
  below it; never three plus one. The DOM ids and `data-total` hooks stay, so the scenario's figures
  still read.
- **Icon colours:** each summary icon chip gets a categorical tone. The kit has `--tone-N` modifiers on
  avatar, chip and badge but not on `.fdy-icon-chip`: add `.fdy-icon-chip--tone-1` … `--tone-8` to
  `src/components/icon-chip.css`, reading the same `--tone-N-bg` / `--tone-N-ink` tokens the others
  read (so the existing contrast gate covers them), document them in COMPONENTS.md, rebuild `dist/`.
  This is a kit addition, listed for the owner in CHANGELOG `[Unreleased]`. Semantic colours stay
  reserved (Diposting keeps success, a negative balance keeps its parentheses).
- **Layout at 1280:** all seven register columns and the row menu fit without sideways scroll and
  "Keterangan" wraps to at most two lines on the sample data. Get there with kit means (the aside's
  width, column `nowrap` choices, the pane's placement); if it needs a kit change, stop and report.
  If no width at or above `md` scrolls sideways any more, move the frozen-column assertion to a
  viewport where the register does scroll, and keep it.

**Files:** `presets/ledger/{identity.css, fonts.css, fonts/plus-jakarta-sans.woff2, fonts/OFL.txt,
DESIGN.md, README.md, index.html}`; the three apps' ledger folders, host pages and copied
`identity.css`/`fonts.css`/font files; `src/components/icon-chip.css` + `dist/`; COMPONENTS.md;
`package.json` `files` (the three new preset files, one by one); `test/presets.test.mjs` (shipped and
copies-match cover `fonts.css` and the woff2; identity contract unchanged); `browser/preset-ledger.mjs`;
the spec (§2.1 file list, §3 identity, §3.4 brief, §6 summary and icons, §10.1); CHANGELOG
`[Unreleased]`; NEXT-UP only if a gap appears.

- [ ] **Step 1: Red first.** Add scenario assertions on every target: the computed `font-family` of
  the page title starts with `"Plus Jakarta Sans"` and `document.fonts.check('16px "Plus Jakarta
  Sans"')` is true after `document.fonts.ready`; `--radius-lg` reads `14px`; `<html data-primary>` is
  `violet`; the sidebar and bottom-nav items each hold an `svg`; the summary shows the three operators
  in order; at 1280 the register's `scrollWidth <= clientWidth`. Extend `test/presets.test.mjs` for the
  new shipped files. Run them; they fail.
- [ ] **Step 2: Identity and font.** `fonts.css`, the font files, `identity.css`, the axes on every host
  page, `package.json` `files`. `npm pack --dry-run` now lists ten preset files.
- [ ] **Step 3: Kit addition.** `.fdy-icon-chip--tone-N`, `node tokens/build.mjs`, COMPONENTS.md.
- [ ] **Step 4: The screen, vanilla first, then Vue, React, Blazor.** Icons, the equation summary, the
  1280 layout. Same markup contract in all four.
- [ ] **Step 5: Docs.** `DESIGN.md` rewritten for the new brief (mood in three words, not "clean",
  "modern" or "intuitive"; the reasons for violet, slate, one font, the radius, the equation), the
  spec sections above, `presets/ledger/README.md` (how to swap the font and icons), CHANGELOG. All
  prose through `/humanizer:humanizer`.
- [ ] **Step 6: Gate.** Everything in Task 12 Steps 1 to 4 again (with `CHROME_BIN` set to real Chrome
  for the headful run), plus screenshots at 1280 and 390, light and dark, for each target, looked at.
- [ ] **Step 7: Commit** `feat(presets): the ledger gets a modern identity` (split into more commits
  if clearer), trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
