/* Browser scenario: the ledger identity preset (spec §10.2) on every target. Run via `npm run test:browser`.
 * Real CDP mouse and keyboard only. The smoke tests run on every stack from the start; the full scenario runs
 * on the stacks in FULL, and each stack joins FULL once its screen passes (plan Tasks 8 to 10). Every stack
 * renders the same DOM contract (spec §9.3), so every assertion is written once. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { withPage } from './harness.mjs';
import { STACKS, presetTargets, skipFor } from './preset-targets.mjs';

const FULL = ['vanilla', 'vanilla-file', 'vue', 'react', 'blazor'];
const live = STACKS.filter((s) => skipFor(s) === false);
let targets = null;
before(async () => { if (live.length > 0) targets = await presetTargets('ledger', live); });
after(async () => { if (targets !== null) await targets.close(); });

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const TITLE = `document.querySelector('.fdy-app__title')?.textContent.trim() === 'Buku besar'`;
/* The identity's one font, as the page uses it: the title's family names it first, the face is loaded, and
   document.fonts.check agrees. check() alone is true for a family no @font-face declares, hence `loaded`. */
const FONT = `document.fonts.ready.then(() => ({
  family: getComputedStyle(document.querySelector('.fdy-app__title')).fontFamily.startsWith('"Plus Jakarta Sans"'),
  check: document.fonts.check('16px "Plus Jakarta Sans"'),
  loaded: [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Plus Jakarta Sans' && f.status === 'loaded') }))`;
/* The summary as the ledger equation: the operators (aria-hidden, so read from the DOM), and each label as
   its text with the white space taken out, so a stack that drops the space after an operator still reads. */
const OPERATORS = `({ ops: [...document.querySelectorAll('#summary [aria-hidden="true"]')].map((e) => e.textContent.trim()).filter((t) => t !== ''),
  labels: [...document.querySelectorAll('#summary dt')].map((d) => d.textContent.replace(/\\s+/g, '')) })`;

/** Load `query` on `stack` at a viewport, reloaded at that size so the page starts there. The page that is
 * already open has finished starting first: Blazor reaches readyState complete while it still downloads its
 * runtime, and a reload then aborts those fetches, which the console reports as errors. */
async function at(p, w, h, ready) {
  await p.waitFor(TITLE, { timeout: 30000 });
  await p.setViewport(w, h);
  await p.evalJS('window.__sized = true');
  await p.cmd('Page.reload', {});
  await p.waitFor(`window.__sized === undefined && document.readyState === 'complete'`, { timeout: 30000 });
  await p.waitFor(ready, { timeout: 30000 });
}

/** The summary's geometry: per item its row, its figure's bottom, whether its label is cut, and how far each
 *  operator's ink centre sits from its icon chip's centre. */
const SUMMARY_ROWS = `document.fonts.ready.then(() => [...document.querySelectorAll('#summary > .fdy-stat')].map((s) => {
  const box = s.getBoundingClientRect(); const dt = s.querySelector('.fdy-stat__label');
  const spans = [...dt.querySelectorAll('span')].map((e) => e.getBoundingClientRect());
  const cut = dt.scrollWidth > dt.clientWidth + 1 || dt.scrollHeight > dt.clientHeight + 1 || spans.some((r) => r.left < box.left - 0.5 || r.right > box.right + 0.5);
  const op = s.querySelector('.ledger-op'); let opOff = null;
  if (op !== null) {
    const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    op.appendChild(m); const base = m.getBoundingClientRect().top; m.remove();
    const cs = getComputedStyle(op); const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; const tm = ctx.measureText(op.textContent);
    const chip = op.nextElementSibling.getBoundingClientRect();
    opOff = base + (tm.actualBoundingBoxDescent - tm.actualBoundingBoxAscent) / 2 - (chip.top + chip.height / 2);
  }
  return { top: Math.round(box.top), bottom: s.querySelector('.fdy-stat__value').getBoundingClientRect().bottom, label: dt.textContent.trim(), cut, opOff };
}))`;

/** Asserts the summary's rows: four items, the figures of each row within 1px, no label cut, operators centred. */
async function summaryRows(p, where) {
  const r = await p.evalJS(SUMMARY_ROWS);
  assert.equal(r.length, 4, `four summary items at ${where}`);
  for (const top of new Set(r.map((i) => i.top))) {
    const row = r.filter((i) => i.top === top);
    const spread = Math.max(...row.map((i) => i.bottom)) - Math.min(...row.map((i) => i.bottom));
    assert.ok(spread <= 1, `figures of ${row.map((i) => i.label).join(' / ')} line up at ${where} (off by ${spread.toFixed(1)}px)`);
  }
  assert.deepEqual(r.filter((i) => i.cut).map((i) => i.label), [], `no summary label is cut at ${where}`);
  /* The screen's `#summary .ledger-op` rule centres the operator with `text-box: trim-both ex alphabetic`, which
     trims its box to the x-height. A browser without text-box leaves it about 3px low, so there the bound is
     4px, which still catches an operator that has left its chip. */
  const trimmed = await p.evalJS(`CSS.supports('text-box', 'trim-both ex alphabetic')`);
  const bound = trimmed ? 1 : 4;
  for (const i of r.filter((x) => x.opOff !== null)) {
    assert.ok(Math.abs(i.opOff) <= bound, `the operator of ${i.label} is centred on its chip within ${bound}px at ${where} (off by ${i.opOff.toFixed(2)}px)`);
  }
}

for (const stack of STACKS) {
  test(`${stack}: loads clean at 1280px and 390px with the ledger identity applied`, { skip: skipFor(stack) }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      /* The shadow asserted is the light one; the identity follows the OS, and a desktop set to Dark would apply the dark one. */
      await p.setColorScheme('light');
      for (const [w, h, density, control] of [[1280, 900, 'compact', '#new-journal'], [390, 844, 'touch', '#new-journal-mobile']]) {
        await at(p, w, h, TITLE);
        await p.waitFor(`!!document.querySelector(${JSON.stringify(control)})`, { timeout: 10000 });
        const look = await json(p, `(() => { const s = getComputedStyle(document.documentElement); const d = document.documentElement.dataset;
          return { primary: d.primary, neutral: d.neutral, density: d.density, radius: s.getPropertyValue('--radius-lg').trim(),
            shadow: s.getPropertyValue('--shadow-1').trim(), control: document.querySelector(${JSON.stringify(control)}).getBoundingClientRect().height }; })()`);
        assert.deepEqual(look, { primary: 'violet', neutral: 'slate', density, radius: '14px', shadow: '0 1px 2px rgba(15,23,42,.06)', control: density === 'compact' ? 32 : 44 }, `at ${w}px`);
        assert.deepEqual(await p.evalJS(FONT), { family: true, check: true, loaded: true }, `the identity's font at ${w}px`);
        /* The navigation of this width carries an icon in every item: the sidebar from 721px, the bottom nav below. */
        const nav = w > 720 ? '.fdy-app__sidebar .fdy-nav__item' : '.fdy-bottomnav .fdy-bottomnav__item';
        assert.deepEqual(await json(p, `[...document.querySelectorAll(${JSON.stringify(nav)})].map((a) => a.querySelector('svg') !== null)`), [true, true, true, true], `icons in ${nav}`);
        assert.deepEqual(await json(p, OPERATORS), { ops: ['+', '−', '='], labels: ['Saldoawal', '+Totaldebit', '−Totalkredit', '=Saldoakhir'] }, `the summary reads as the ledger equation at ${w}px`);
        assert.deepEqual(p.errors, [], `errors at ${w}px`);
      }
    });
  });
}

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
/* Contrast of the summary as painted. For each item: the label, the operator, the figure and the icon against
   what is behind each (translucent layers composited bottom-up), its icon chip's tone, and for "Saldo akhir"
   whether its surface and figure are the primary soft and strong tokens. */
const SUMMARY_CONTRAST = `(() => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const behind = (el) => { const layers = []; for (let e = el; e !== null; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] >= 1) break; }
    return layers.reverse().reduce((acc, c) => over(c, acc), [255, 255, 255, 1]); };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (el) => { const bg = behind(el); const fg = over(rgba(getComputedStyle(el).color), bg); const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
  const token = (host, name) => { const probe = document.createElement('span'); probe.style.color = 'var(' + name + ')'; host.appendChild(probe); const c = getComputedStyle(probe).color; probe.remove(); return rgba(c).join(); };
  const items = [...document.querySelectorAll('#summary > *')].map((stat) => {
    const chip = stat.querySelector('.fdy-icon-chip');
    const op = [...stat.querySelectorAll('[aria-hidden="true"]')].find((e) => e.textContent.trim() !== '');
    const ratios = { label: ratio(stat.querySelector('dt')), value: ratio(stat.querySelector('dd')), icon: chip === null ? 0 : ratio(chip) };
    if (op !== undefined) ratios.operator = ratio(op);
    return { label: stat.querySelector('dt').textContent.trim(), tone: chip === null ? null : ([...chip.classList].find((c) => /^fdy-icon-chip--tone-/.test(c)) ?? '').replace('fdy-icon-chip--', ''), ratios };
  });
  const last = document.querySelector('#summary > :last-child');
  return { items, closing: { background: rgba(getComputedStyle(last).backgroundColor).join() === token(last, '--color-primary-soft'),
    value: rgba(getComputedStyle(last.querySelector('dd')).color).join() === token(last, '--color-primary-strong') } };
})()`;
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
/** The register table row of journal `no`, found by the text of its No. cell (spec §9.3), as page-side code. */
const ROW_TR = (no) => `[...document.querySelectorAll('#register tbody tr')].find((r) => r.children[1]?.textContent.trim() === ${JSON.stringify(no)})`;
const detailTitle = (p) => p.evalJS(`document.querySelector('#detail-title')?.textContent.trim() ?? null`);
const DRAWER_OPEN = `!!document.querySelector('dialog.fdy-drawer[open] #detail-title')`;

async function pickPeriodNextJanuary(p) {
  await p.clickCenter('#period .fdy-datepicker__trigger');
  await p.waitFor(`document.querySelectorAll('#period .fdy-cal__month').length === 12`);
  await p.clickCenter('#period .fdy-cal__head > .fdy-cal__nav:last-child');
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

  /* The summary is four across from md and two by two below it, never three and one. */
  test(`${stack}: the summary is four across from md and two by two below it`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const [w, rows] of [[1280, [4]], [1000, [4]], [960, [4]], [959, [2, 2]], [800, [2, 2]], [390, [2, 2]]]) {
        await at(p, w, 900, READY);
        const got = await json(p, `(() => { const tops = [...document.querySelectorAll('#summary > *')].map((s) => Math.round(s.getBoundingClientRect().top));
          return [...new Set(tops)].map((t) => tops.filter((x) => x === t).length); })()`);
        assert.deepEqual(got, rows, `items per row at ${w}px`);
      }
      assert.deepEqual(p.errors, []);
    });
  });

  /* The summary reads as a grid, so the figures of one row share a baseline even when one label wraps and
     its neighbour does not, and no label is cut to make them fit. With a filter on, the middle labels grow to
     "Total debit (terlihat)" and "Total kredit (terlihat)", so the same holds there too. Each operator's ink
     (measured through a canvas from its baseline) is centred on its icon chip. */
  test(`${stack}: the summary's figures line up in each row, no label is cut, and the operators sit centred`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const w of [390, 800, 1280]) {
        await at(p, w, 900, READY);
        await summaryRows(p, `${w}px`);
      }
      await at(p, 960, 900, READY);
      await p.clickCenter('#status-chips [data-value="posted"]');
      await p.waitFor(`document.querySelector('#summary-debit-label').textContent === 'Total debit (terlihat)'`);
      await summaryRows(p, '960px with a filter on');
      await p.setViewport(390, 900);
      await p.waitFor(`innerWidth === 390 && document.querySelector('#summary-credit-label').textContent === 'Total kredit (terlihat)'`);
      await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
      await summaryRows(p, '390px with a filter on');
      assert.deepEqual(p.errors, []);
    });
  });

  /* Every label, operator, figure and icon of the summary reads at 4.5:1 on what is actually behind it, in
     both themes; "Saldo akhir" sits on --color-primary-soft with --color-primary-strong figures. Colours are
     read back through a canvas, so any colour syntax the kit emits compares, and a translucent background
     is composited over the ancestors under it. */
  test(`${stack}: the summary's text and icons read at 4.5:1 in light and dark`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const scheme of ['light', 'dark']) {
        await p.setColorScheme(scheme);
        await at(p, 1280, 900, READY);
        const r = await json(p, SUMMARY_CONTRAST);
        assert.equal(r.items.length, 4, `four summary items in ${scheme}`);
        const tones = r.items.map((i) => i.tone);
        assert.ok(tones.every((t) => /^tone-[1-8]$/.test(t)) && new Set(tones).size === 4, `each icon chip has its own categorical tone in ${scheme}: ${tones}`);
        assert.deepEqual(r.closing, { background: true, value: true }, `Saldo akhir on --color-primary-soft with --color-primary-strong figures in ${scheme}`);
        for (const i of r.items) {
          for (const [part, ratio] of Object.entries(i.ratios)) assert.ok(ratio >= 4.5, `${i.label} ${part} ${ratio.toFixed(2)}:1 in ${scheme}`);
        }
      }
      assert.deepEqual(p.errors, []);
    });
  });

  /* .fdy-page__columns counts only a rail that shows, so the pane hidden below 1280 by .fdy-hide-below-lg
     leaves the register the whole content width. */
  test(`${stack}: without the detail pane the register takes the whole content width (1000)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1000, 900, READY);
      const w = await json(p, `({ main: document.querySelector('.fdy-page__main').getBoundingClientRect().width,
        columns: document.querySelector('.fdy-page__columns').getBoundingClientRect().width })`);
      assert.ok(Math.abs(w.main - w.columns) < 1, `register column ${w.main}px of ${w.columns}px`);
      assert.deepEqual(p.errors, []);
    });
  });

  /* On a phone the filter bar stacks its fields, and the period picker fills its row like the account field
     under it. A picker standing on its own keeps the kit's narrower cap, which only lifts for a picker that is
     a direct child of its .fdy-field. */
  test(`${stack}: on a phone the period picker fills the filter bar's width (390)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 390, 844, READY);
      const w = await json(p, `(() => { const picker = document.querySelector('#period.fdy-datepicker, #period .fdy-datepicker');
        const bar = picker.closest('.fdy-filterbar'); const cs = getComputedStyle(bar);
        return { picker: picker.getBoundingClientRect().width, column: bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }; })()`);
      assert.ok(w.picker / w.column > 0.99, `the period picker is ${w.picker}px of the ${w.column}px column`);
      assert.deepEqual(p.errors, []);
    });
  });

  /* At 1280 with the pane beside it the register is narrower than its eight columns. The date and the number
     stay on one line (JV-2026-0009-R used to break at its hyphens) and frozen, so a row keeps its identity
     while the table scrolls sideways under a real wheel. */
  test(`${stack}: the date and the number stay on one line and in place while the register scrolls (1280)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      const NO_CELL = `[...document.querySelectorAll('#register tbody tr')].find((r) => r.children[1]?.textContent.trim() === 'JV-2026-0009-R').children`;
      const cells = () => json(p, `(() => { const c = ${NO_CELL};
        const lines = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; };
        const s = document.querySelector('#register .fdy-table-scroll');
        return { dateH: c[0].getBoundingClientRect().height, noH: c[1].getBoundingClientRect().height, noLines: lines(c[1]), dateLines: lines(c[0]),
          dateLeft: c[0].getBoundingClientRect().left, noLeft: c[1].getBoundingClientRect().left, scrollLeft: s.scrollLeft, maxScroll: s.scrollWidth - s.clientWidth }; })()`);
      const before = await cells();
      assert.deepEqual([before.noLines, before.dateLines], [1, 1], 'the number and the date each sit on one line');
      assert.equal(before.noH, before.dateH, 'the number cell is as tall as the date cell');
      assert.ok(before.maxScroll > 0, `the register overflows its column at 1280px, so it scrolls (max ${before.maxScroll})`);
      const box = await json(p, `(() => { const r = document.querySelector('#register .fdy-table-scroll').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 }; })()`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box.x, y: box.y, deltaX: 3000, deltaY: 0 });
      await p.waitFor(`(() => { const s = document.querySelector('#register .fdy-table-scroll'); return s.scrollLeft > 0 && s.scrollLeft >= s.scrollWidth - s.clientWidth - 1; })()`);
      const after = await cells();
      assert.ok(Math.abs(after.noLeft - before.noLeft) < 1, `scrolled fully right, the number cell keeps its left edge: ${after.noLeft} vs ${before.noLeft}`);
      assert.ok(Math.abs(after.dateLeft - before.dateLeft) < 1, `scrolled fully right, the date (Tanggal) cell keeps its left edge: ${after.dateLeft} vs ${before.dateLeft}`);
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

  test(`${stack}: Enter on a focused table row opens its journal in the drawer (spec §7.1)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1000, 900, READY);
      assert.equal(await p.evalJS(`(() => { const r = ${ROW_TR('JV-2026-0008')}; r.focus(); return document.activeElement === r; })()`), true);
      await p.pressKey('Enter');
      await p.waitFor(DRAWER_OPEN);
      assert.equal(await detailTitle(p), 'JV-2026-0008');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: the detail pane keeps a name while nothing is selected`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      assert.equal(await p.evalJS(`document.querySelector('#detail-pane').getAttribute('aria-label')`), 'Detail jurnal');
      assert.equal(await p.evalJS(`document.querySelector('#detail-pane').hasAttribute('aria-labelledby')`), false);
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: the account picker's close button closes it and returns focus to its opener`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.clickCenter('#account .fdy-input-group__btn');
      await p.waitFor(`!!document.querySelector('dialog.fdy-modal--cfl[open] .fdy-cfl__row')`, { timeout: 8000 });
      await p.clickCenter('dialog.fdy-modal--cfl[open] .fdy-modal__close');
      await p.waitFor(`!document.querySelector('dialog.fdy-modal--cfl[open]')`, { timeout: 3000 });
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#account .fdy-input-group__btn')`), true, 'focus is back on the picker button');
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
      await p.waitFor(`${READY} && document.activeElement?.id === 'main'`, { timeout: 8000 });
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

  test(`${stack}: the period picker and the journal date picker name their arrows and titles in Indonesian`, { skip }, async () => {
    /* The accessible names of a calendar head under `scope`: the first arrow, the title button, the last arrow. */
    const HEAD_NAMES = (scope) => `(() => { const h = document.querySelector(${JSON.stringify(`${scope} .fdy-cal__head`)});
      if (h === null) return null; const b = [...h.querySelectorAll('button')];
      return { prev: b[0].getAttribute('aria-label'), title: b.length > 2 ? b[1].getAttribute('aria-label') : null, next: b[b.length - 1].getAttribute('aria-label') }; })()`;
    /* Vanilla and Blazor run the enhancer, whose titles are templates naming the period shown; the Vue and
       React wrappers take one plain string per title and name no year-grid title (NEXT-UP.md). */
    const templated = stack !== 'vue' && stack !== 'react';
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.clickCenter('#period .fdy-datepicker__trigger');
      await p.waitFor(`document.querySelectorAll('#period .fdy-cal__month').length === 12`);
      const months = await json(p, HEAD_NAMES('#period'));
      assert.equal(months.prev, 'Tahun sebelumnya', 'month grid, previous');
      assert.equal(months.next, 'Tahun berikutnya', 'month grid, next');
      assert.equal(months.title, templated ? '2026, pilih tahun' : 'Pilih tahun', 'month grid, title');
      await p.clickCenter('#period .fdy-cal__title');
      await p.waitFor(`!!document.querySelector('#period .fdy-cal__year')`);
      const years = await json(p, HEAD_NAMES('#period'));
      assert.deepEqual([years.prev, years.next], ['Rentang tahun sebelumnya', 'Rentang tahun berikutnya'], 'year grid');
      if (templated) assert.equal(years.title, '2016 sampai 2027, kembali ke bulan', 'year grid, title');
      await p.pressKey('Escape');
      await p.waitFor(`![...document.querySelectorAll('#period .fdy-cal__head')].some((h) => h.getClientRects().length > 0)`);

      await p.clickCenter('#new-journal');
      await p.waitFor(VISIBLE('#journal-form'));
      await p.clickCenter('#journal-form .fdy-datepicker__trigger');
      await p.waitFor(VISIBLE('#journal-form .fdy-cal__day'));
      const days = await json(p, HEAD_NAMES('#journal-form'));
      assert.equal(days.prev, 'Bulan sebelumnya', 'day grid, previous');
      assert.equal(days.next, 'Bulan berikutnya', 'day grid, next');
      assert.equal(days.title, templated ? 'Desember 2026, pilih bulan' : 'Pilih bulan', 'day grid, title');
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

/* ---- The write side (plan Task 6) -------------------------------------------------------------- */

const TOAST = (text) => `[...document.querySelectorAll('.fdy-toast')].some((t) => t.textContent.includes(${JSON.stringify(text)}))`;
const OPEN_DIALOG_TEXT = (text) => `[...document.querySelectorAll('dialog[open]')].some((d) => d.textContent.includes(${JSON.stringify(text)}))`;
/** The buttons of the open confirmation (Freeday.confirm marks its dialog data-fdy-confirm) and of the open form dialog. */
const CONFIRM_BUTTONS = 'dialog[data-fdy-confirm][open] button';
const FORM_BUTTONS = 'dialog[open]:not([data-fdy-confirm]) button';
const lineInput = (k, field) => `document.querySelectorAll('#journal-form [data-line]')[${k}].querySelector('input[data-field="${field}"]')`;
/** A detail fact (a dt and the dd after it), so the check holds whatever whitespace a stack renders between them. */
const DETAIL_FACT = (term, value) => `[...document.querySelectorAll('#detail dt')].some((dt) => dt.textContent.trim() === ${JSON.stringify(term)} && dt.nextElementSibling?.textContent.trim() === ${JSON.stringify(value)})`;

/** Type over a field's whole value, as a person selecting it and typing does. */
async function typeOver(p, expr, text, what) {
  const sel = await aim(p, expr, what);
  await p.clickCenter(sel);
  await p.evalJS(`document.querySelector('[data-aim]').select()`);
  await p.insertText(text);
}
const rowOf = async (p, no) => (await table(p)).rows.find((r) => r[1] === no) ?? null;
const closing = async (p) => (await summary(p)).closing;
/** Reverse the open journal with a reversal dated 5 January 2027, picked in the reversal form's own calendar. */
async function reverseOnJanuaryFifth(p) {
  await p.clickCenter('#detail [data-action="reverse"]');
  await p.waitFor(VISIBLE('#reverse-form'));
  await p.clickCenter('#reverse-form .fdy-datepicker__trigger');
  await p.waitFor(VISIBLE('#reverse-form .fdy-cal__day'));
  await p.clickCenter('#reverse-form .fdy-cal__head > .fdy-cal__nav:last-child');
  await p.waitFor(`document.querySelector('#reverse-form .fdy-cal__title')?.textContent.includes('2027')`);
  await p.clickCenter(await aim(p, `[...document.querySelectorAll('#reverse-form .fdy-cal__day:not(.is-outside)')].find((b) => b.textContent.trim() === '5')`, 'day 5'));
  await p.waitFor(`document.querySelector('#reverse-form .fdy-datepicker__trigger').closest('[data-value]').getAttribute('data-value') === '2027-01-05'`);
  await typeOver(p, `document.querySelector('#rv-reason')`, 'Salah akun beban', 'reason');
  await p.clickCenter('#rv-save');
}
/** The register is back for `label`, with journal `no` open in the detail. */
const SHOWING = (label, no) => `${READY} && document.querySelector('#register-period').textContent.trim() === ${JSON.stringify(label)}
  && document.querySelector('#detail-title')?.textContent.trim() === ${JSON.stringify(no)}`;
const PERIOD_VALUE = `(document.querySelector('#period[data-value]') ?? document.querySelector('#period [data-value]'))?.getAttribute('data-value') ?? null`;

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
      assert.deepEqual(await json(p, `[...${ROW_TR('JV-2026-0016')}.children].slice(0, 2).map((c) => [...c.classList].filter((k) => k.startsWith('fdy-table__')).sort())`),
        [['fdy-table__freeze', 'fdy-table__nowrap'], ['fdy-table__freeze', 'fdy-table__freeze--edge', 'fdy-table__nowrap']], 'a new row keeps the date and the number on one line and frozen');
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
      /* Escape asks, a rejected Escape keeps the form, and the next Escape asks again (the second cancel of a row is
         one Chrome does not let a page cancel, so the page takes the key itself). */
      await p.pressKey('Escape');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      await p.pressKey('Escape');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Buang perubahan?')}`);
      assert.equal(await vis(p, '#journal-form'), true, 'a rejected Escape leaves the form open');
      await p.pressKey('Escape');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      assert.equal(await vis(p, '#journal-form'), true, 'the second Escape asks again, the form is still open');
      await clickText(p, CONFIRM_BUTTONS, 'Lanjut mengedit');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Buang perubahan?')} && ${VISIBLE('#journal-form')}`);
      await p.clickCenter('#journal-modal .fdy-modal__close');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      await clickText(p, CONFIRM_BUTTONS, 'Lanjut mengedit');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Buang perubahan?')} && ${VISIBLE('#journal-form')}`);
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

  /* The confirmation leaves the page, and focus is back in the form, before its answer arrives: the kit settles
     an Escape on the dialog's close event, a task later, and Blazor adds the hop to .NET. A key pressed in that
     gap is the form's own and must ask again, not vanish. Two Escapes sent back to back land in it every time. */
  test(`${stack}: an Escape pressed right after the one that answers the question asks again`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0014');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0014'`);
      await p.clickCenter('#detail [data-action="edit"]');
      await p.waitFor(VISIBLE('#journal-form'));
      await typeOver(p, `document.querySelector('#jf-desc')`, 'Tagihan listrik dan air Desember', 'description');
      await p.pressKey('Escape');
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      const esc = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27, modifiers: 0 };
      await Promise.all([
        p.cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...esc }), p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...esc }),
        p.cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...esc }), p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...esc }),
      ]);
      await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
      assert.equal(await p.evalJS(`document.querySelectorAll('dialog[data-fdy-confirm][open]').length`), 1, 'one question, not two');
      assert.equal(await vis(p, '#journal-form'), true, 'the form is still open');
      await clickText(p, CONFIRM_BUTTONS, 'Lanjut mengedit');
      await p.waitFor(`!${OPEN_DIALOG_TEXT('Buang perubahan?')} && ${VISIBLE('#journal-form')}`);
      assert.deepEqual(p.errors, []);
    });
  });

  /* Holding Escape: the key repeats every 30ms or so, so several close requests land in the one gap between
     the question leaving the page and its answer. They are one intention: the answer that was pending settles
     as keep editing, one fresh question takes all of them, and whatever the person answers to it ends them all.
     This opens a changed Edit form, asks, and holds Escape through the gap: the first repeat answers the
     question, the rest land behind it. It returns once the merged question is open and the rest have had their
     turn, with window.__mostOpen counting the most questions ever open at once. */
  async function holdEscapeThroughGap(p) {
    await at(p, 1280, 900, READY);
    await clickRow(p, 'JV-2026-0014');
    await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0014'`);
    await p.clickCenter('#detail [data-action="edit"]');
    await p.waitFor(VISIBLE('#journal-form'));
    await typeOver(p, `document.querySelector('#jf-desc')`, 'Tagihan listrik dan air Desember', 'description');
    assert.equal(await p.evalJS(`(() => { window.__mostOpen = 0; const count = () => {
        window.__mostOpen = Math.max(window.__mostOpen, document.querySelectorAll('dialog[data-fdy-confirm][open]').length); };
      new MutationObserver(count).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] }); return true; })()`), true);
    await p.pressKey('Escape');
    await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
    const esc = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27, modifiers: 0 };
    const held = [];
    for (let i = 0; i < 4; i++) held.push(p.cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...esc }), p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...esc }));
    await Promise.all(held);
    await p.waitFor(OPEN_DIALOG_TEXT('Buang perubahan?'));
    /* Whatever is still queued behind the answer has had its turn by now. */
    await sleep(500);
    assert.equal(await p.evalJS('window.__mostOpen'), 1, 'never two questions open at once');
    assert.equal(await p.evalJS(`document.querySelectorAll('dialog[data-fdy-confirm][open]').length`), 1, 'keeping the edit asks exactly once more');
    assert.equal(await vis(p, '#journal-form'), true, 'the form is still open');
  }

  test(`${stack}: Escapes held down through the answer gap ask one question, and Buang ends them`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await holdEscapeThroughGap(p);
      await clickText(p, CONFIRM_BUTTONS, 'Buang');
      await p.waitFor(`!${VISIBLE('#journal-form')} && !document.querySelector('dialog[data-fdy-confirm][open]')`);
      await sleep(500);
      assert.equal(await p.evalJS(`!!document.querySelector('dialog[open]')`), false, 'Buang closes the form and nothing asks after it');
      assert.equal(await p.evalJS('window.__mostOpen'), 1, 'still never two at once');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: Escapes held down through the answer gap ask one question, and keeping the edit ends them`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await holdEscapeThroughGap(p);
      await clickText(p, CONFIRM_BUTTONS, 'Lanjut mengedit');
      await p.waitFor(`!document.querySelector('dialog[data-fdy-confirm][open]')`);
      await sleep(500);
      assert.equal(await p.evalJS(`!!document.querySelector('dialog[data-fdy-confirm][open]')`), false, 'keep editing is the answer for every Escape that was held');
      assert.equal(await vis(p, '#journal-form'), true, 'and the form stays open');
      assert.equal(await p.evalJS('window.__mostOpen'), 1, 'still never two at once');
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
      /* Every title the form shows from here on: it reads Edit {no} only after a post that failed. */
      assert.equal(await p.evalJS(`(() => { const t = document.querySelector('#journal-modal .fdy-modal__title'); window.__titles = [t.textContent.trim()];
        new MutationObserver(() => window.__titles.push(t.textContent.trim())).observe(t, { childList: true, characterData: true, subtree: true }); return true; })()`), true);
      await clickText(p, CONFIRM_BUTTONS, 'Posting jurnal baru');
      await p.waitFor(TOAST('JV-2026-0016 diposting'), { timeout: 8000 });
      await p.waitFor(READY);
      assert.deepEqual([...new Set(await json(p, 'window.__titles'))], ['Jurnal baru'], 'the title stays Jurnal baru through a save and post that work');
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
      assert.equal(await p.evalJS(DETAIL_FACT('Diposting', '23/12/2026 16:00')), true, 'the detail shows when it was posted');
      assert.deepEqual(p.errors, []);
    });
  });

  /* An answer reaches the screen's code after the question has left the page (in Blazor, after the hop to .NET).
     A second press of the action in that window must not ask again while the first one runs. The accept and the
     second press go out back to back, as a quick double press does. */
  test(`${stack}: Posting pressed again right after the question is accepted does not ask twice`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      const post = JSON.parse(await p.evalJS(`(() => { const r = document.querySelector('#detail [data-action="post"]').getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()`));
      await p.clickCenter('#detail [data-action="post"]');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting JV-2026-0013?'));
      assert.equal(await p.evalJS(`(() => { window.__asked = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes)
        if (n.nodeType === 1 && n.matches('dialog[data-fdy-confirm]')) window.__asked += 1; }).observe(document.body, { childList: true }); return true; })()`), true);
      /* hoverCenter settles the confirmation's entry animation, so the accept button's centre is where it stays. */
      await p.hoverCenter('dialog[data-fdy-confirm][open] [data-fdy-confirm-accept]');
      const accept = JSON.parse(await p.evalJS(`(() => { const r = document.querySelector('dialog[data-fdy-confirm][open] [data-fdy-confirm-accept]').getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()`));
      const press = (at) => [
        p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y }),
        p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 }),
        p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 }),
      ];
      await Promise.all([...press(accept), ...press(post)]);
      await p.waitFor(`${TOAST('JV-2026-0013 diposting')} && document.querySelector('#detail-status').textContent.trim() === 'Diposting'`, { timeout: 8000 });
      await p.waitFor(READY);
      assert.equal(await p.evalJS('window.__asked'), 0, 'no second question was asked');
      assert.equal(await p.evalJS(`!!document.querySelector('dialog[open]')`), false, 'no dialog is left open');
      assert.deepEqual(p.errors, []);
    });
  });

  /* The form's own question: focus is back on Simpan & posting, inside the form, the moment the question leaves
     the page. An Escape sent right behind the accept must find the save already running, not a changed form to
     ask about. */
  test(`${stack}: an Escape right after Simpan & posting is accepted neither asks nor closes the form early`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0015');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
      await p.clickCenter('#detail [data-action="copy"]');
      await p.waitFor(VISIBLE('#journal-form'));
      await typeOver(p, `document.querySelector('#jf-desc')`, 'Air minum kantor Januari', 'description');
      await p.clickCenter('#jf-save-post');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting jurnal baru?'));
      assert.equal(await p.evalJS(`(() => { window.__asked = 0; window.__shutEarly = false; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes)
        if (n.nodeType === 1 && n.matches('dialog[data-fdy-confirm]')) window.__asked += 1; }).observe(document.body, { childList: true });
        const f = document.querySelector('#journal-form'); const shut = () => { if (!f.isConnected || !f.checkVisibility()) { if (!document.querySelector('.fdy-toast')) window.__shutEarly = true; return true; } return false; };
        const tick = () => { if (!shut()) requestAnimationFrame(tick); }; requestAnimationFrame(tick); return true; })()`), true);
      await p.hoverCenter('dialog[data-fdy-confirm][open] [data-fdy-confirm-accept]');
      const accept = JSON.parse(await p.evalJS(`(() => { const r = document.querySelector('dialog[data-fdy-confirm][open] [data-fdy-confirm-accept]').getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()`));
      const esc = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27, modifiers: 0 };
      await Promise.all([
        p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: accept.x, y: accept.y }),
        p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: accept.x, y: accept.y, button: 'left', buttons: 1, clickCount: 1 }),
        p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: accept.x, y: accept.y, button: 'left', buttons: 0, clickCount: 1 }),
        p.cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...esc }), p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...esc }),
      ]);
      await p.waitFor(TOAST('JV-2026-0016 diposting'), { timeout: 8000 });
      /* The post closes the form; the modal's exit animation decides when it stops being visible. */
      await p.waitFor(`${READY} && !${VISIBLE('#journal-form')}`);
      assert.equal(await p.evalJS('window.__asked'), 0, 'the Escape asked nothing');
      assert.equal(await p.evalJS('window.__shutEarly'), false, 'the form stayed open until the post was done');
      assert.equal(await p.evalJS(`!!document.querySelector('dialog[open]')`), false, 'no dialog is left open');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: a row's menu deletes a draft after the same question`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.clickCenter(await aim(p, `document.querySelector('#register [aria-label="Aksi untuk JV-2026-0014"]')`, 'row menu trigger'));
      const ITEM = `[...${ROW_TR('JV-2026-0014')}.querySelectorAll('.fdy-menu__item[data-key="delete"]')].find((b) => b.getClientRects().length > 0)`;
      await p.waitFor(`!!(${ITEM})`);
      await p.clickCenter(await aim(p, ITEM, 'Hapus item'));
      await p.waitFor(OPEN_DIALOG_TEXT('Hapus JV-2026-0014?'));
      await clickText(p, CONFIRM_BUTTONS, 'Hapus JV-2026-0014');
      await p.waitFor(TOAST('JV-2026-0014 dihapus'), { timeout: 8000 });
      await p.waitFor(READY);
      assert.equal(await rowOf(p, 'JV-2026-0014'), null, 'the row is gone');
      assert.equal((await table(p)).rows.length, 11);
      assert.deepEqual(p.errors, []);
    });
  });

  /* From the accept until the register reloads, the journal's actions stay disabled: in between, the journal
     shown is already posted or gone, so a second Posting or Hapus would act on a journal that no longer allows
     it. A MutationObserver sees every state the DOM passes through, including one no render frame shows. */
  for (const [action, number, accept, done] of [['post', 'JV-2026-0013', 'Posting JV-2026-0013', 'JV-2026-0013 diposting'],
    ['delete', 'JV-2026-0014', 'Hapus JV-2026-0014', 'JV-2026-0014 dihapus']]) {
    test(`${stack}: after ${accept} is accepted, Posting and Hapus stay disabled until the register reloads`, { skip }, async () => {
      await withPage(targets.url(stack, ''), async (p) => {
        await at(p, 1280, 900, READY);
        await clickRow(p, number);
        await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === ${JSON.stringify(number)}`);
        await p.clickCenter(`#detail [data-action="${action}"]`);
        await p.waitFor(`!!document.querySelector('dialog[data-fdy-confirm][open]')`);
        assert.equal(await p.evalJS(`(() => { window.__busySeen = false; window.__reenabled = [];
          const look = () => { for (const name of ['post', 'delete']) {
            const b = document.querySelector('#detail [data-action="' + name + '"]');
            /* A hidden detail (nothing selected) keeps its old buttons, out of reach. */
            if (b === null || b.getClientRects().length === 0) continue;
            if (b.disabled) window.__busySeen = true;
            else if (window.__busySeen && !document.body.innerText.includes('Memuat transaksi')) window.__reenabled.push(name);
          } };
          new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] }); return true; })()`), true);
        await clickText(p, CONFIRM_BUTTONS, accept);
        await p.waitFor(TOAST(done), { timeout: 8000 });
        await p.waitFor(READY);
        assert.equal(await p.evalJS('window.__busySeen'), true, 'the accept disabled the actions, or this test proves nothing');
        assert.deepEqual(await json(p, 'window.__reenabled'), [], 'no action came back before the reload');
        assert.deepEqual(p.errors, []);
      });
    });
  }

  test(`${stack}: deleting a draft asks with tone danger, then the row and the detail go`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0014');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0014'`);
      await p.clickCenter('#detail [data-action="delete"]');
      await p.waitFor(OPEN_DIALOG_TEXT('2 baris jurnal ikut terhapus'));
      assert.equal(await p.evalJS(`[...document.querySelectorAll(${JSON.stringify(CONFIRM_BUTTONS)})].find((b) => b.textContent.trim() === 'Hapus JV-2026-0014')?.classList.contains('fdy-btn--danger')`), true);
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
      /* At 1280 the toast sits over the foot of the pane, where the reversal's links are; a reader closes it
         first, as here, with its own × ("Tutup"). */
      await p.clickCenter('.fdy-toast .fdy-toast__close');
      await p.waitFor(`!${TOAST('JV-2026-0015 dibalik dengan JV-2026-0015-R')}`);
      await p.clickCenter('#detail [data-action="open-original"]');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
      await p.waitFor(`document.querySelector('#detail').textContent.includes('Dibalik oleh JV-2026-0015-R')`);
      await p.clickCenter('#detail [data-action="open-reversal"]');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015-R'`);
      assert.equal(await rowCurrent(p, 'JV-2026-0015-R'), 'true');
      assert.deepEqual(p.errors, []);
    });
  });

  /* A change can leave its journal outside the register on screen: here a reversal dated in January while
     December is shown. Nothing is selected then, the drawer closes, and focus goes to #main; the toast has
     named the journal. The date is picked in the reversal form's own calendar. */
  test(`${stack}: a reversal dated outside the shown period clears the selection and focuses #main (1280, 1000)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const w of [1280, 1000]) {
        await at(p, w, 900, READY);
        await clickRow(p, 'JV-2026-0015');
        await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
        if (w === 1000) assert.equal(await p.evalJS(DRAWER_OPEN), true, 'below 1280 the journal opens in the drawer');
        await reverseOnJanuaryFifth(p);
        await p.waitFor(TOAST('JV-2026-0015 dibalik dengan JV-2026-0015-R'), { timeout: 8000 });
        await p.waitFor(`${READY} && !document.querySelector('dialog[open]')`, { timeout: 8000 });
        assert.equal((await rowOf(p, 'JV-2026-0015'))[6], 'Dibalik', `at ${w}px`);
        assert.equal(await rowOf(p, 'JV-2026-0015-R'), null, 'the January reversal is not in the December register');
        assert.equal(await closing(p), '10.850.000', 'a reversal dated in January leaves December where it was');
        assert.equal(await p.evalJS(`[...document.querySelectorAll('#register tbody tr')].some((r) => r.getAttribute('aria-current') === 'true')`), false, 'no row is current');
        if (w === 1280) assert.equal(await p.evalJS(`document.querySelector('#detail').textContent.includes('Pilih transaksi untuk melihat jurnalnya')`), true);
        /* At 1000 the drawer's close event moves focus to #main, and a dialog fires close a task after it shuts. */
        await p.waitFor(`document.activeElement?.id === 'main'`);
        assert.deepEqual(p.errors, [], `errors at ${w}px`);
      }
      await pickPeriodNextJanuary(p);
      await p.waitFor(`${READY} && document.querySelector('#register-period').textContent.trim() === 'Januari 2027'`, { timeout: 8000 });
      assert.deepEqual((await rowOf(p, 'JV-2026-0015-R')).slice(0, 7), ['05/01/2027', 'JV-2026-0015-R', 'Pembalikan JV-2026-0015', '300.000', '', '11.150.000', 'Diposting']);
      assert.deepEqual(await summary(p), { opening: '10.850.000', debit: '300.000', credit: '0', closing: '11.150.000' });
      assert.deepEqual(p.errors, []);
    });
  });

  /* A reversal link names a journal that may be dated in another month (an accrual is reversed on the first
     days of the next one). Following it moves the register to that month, the same account, and opens the
     journal there: its row is current, the pane or the drawer the link was in shows it, focus is on its title. */
  test(`${stack}: a reversal link opens its journal in that journal's period (1000, 1280, and from the row menu)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      /* A link that leads nowhere would time out silently; say what the page shows instead. */
      const waitShowing = async (w, label, no) => {
        try {
          await p.waitFor(SHOWING(label, no), { timeout: 8000 });
        } catch (err) {
          const seen = { period: await p.evalJS(`document.querySelector('#register-period')?.textContent.trim() ?? null`), title: await detailTitle(p),
            shell: await p.evalJS(`!!document.querySelector('.fdy-app')`), errors: p.errors.map(String) };
          assert.deepEqual(seen, { period: label, title: no, shell: true, errors: [] }, `at ${w}px (${err.message.split('\n')[0]})`);
        }
      };
      const expectOpen = async (w, no, period) => {
        assert.equal(await p.evalJS(PERIOD_VALUE), period, `the period picker shows ${period} at ${w}px`);
        assert.equal(await rowCurrent(p, no), 'true', `${no} is the current row at ${w}px`);
        const place = await json(p, `(() => { const r = ${ROW_TR(no)}.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: innerHeight }; })()`);
        /* scrollIntoView({ block: 'nearest' }) may leave a fraction of a pixel past the edge. */
        assert.ok(place.top >= 0 && place.bottom <= place.height + 1, `${no}'s row is in view at ${w}px: ${JSON.stringify(place)}`);
        assert.equal(await p.evalJS(DRAWER_OPEN), w === 1000, `the drawer is ${w === 1000 ? 'still open' : 'not used'} at ${w}px`);
        assert.equal(await p.evalJS(`document.activeElement?.id ?? null`), 'detail-title', `focus is on the detail title at ${w}px`);
        assert.deepEqual(p.errors, [], `errors at ${w}px`);
      };
      for (const w of [1000, 1280]) {
        await at(p, w, 900, READY);
        await clickRow(p, 'JV-2026-0015');
        await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0015'`);
        await reverseOnJanuaryFifth(p);
        await p.waitFor(TOAST('JV-2026-0015 dibalik dengan JV-2026-0015-R'), { timeout: 8000 });
        assert.equal(await p.evalJS(`document.querySelector('.fdy-toast__close')?.getAttribute('aria-label') ?? null`), 'Tutup',
          `the toast's close button is named in Indonesian at ${w}px`);
        /* At 1280 the toast sits over the pane's action buttons; a reader would close it first. */
        await p.clickCenter('.fdy-toast__close');
        await p.waitFor(`${READY} && !document.querySelector('dialog[open]') && !document.querySelector('.fdy-toast')`, { timeout: 8000 });
        await clickRow(p, 'JV-2026-0015');
        await p.waitFor(`${VISIBLE('#detail [data-action="open-reversal"]')} && document.querySelector('#detail-title').textContent.trim() === 'JV-2026-0015'`);
        await p.clickCenter('#detail [data-action="open-reversal"]');
        await waitShowing(w, 'Januari 2027', 'JV-2026-0015-R');
        await expectOpen(w, 'JV-2026-0015-R', '2027-01');
        await p.clickCenter('#detail [data-action="open-original"]');
        await waitShowing(w, 'Desember 2026', 'JV-2026-0015');
        await expectOpen(w, 'JV-2026-0015', '2026-12');
        if (w !== 1000) continue;
        /* Back in December at 1000: the same link from the row's menu, which opens the drawer first. */
        await p.pressKey('Escape');
        await p.waitFor(`!document.querySelector('dialog[open]')`);
        await p.clickCenter(await aim(p, `document.querySelector('#register [aria-label="Aksi untuk JV-2026-0015"]')`, 'row menu trigger'));
        const ITEM = `[...${ROW_TR('JV-2026-0015')}.querySelectorAll('.fdy-menu__item[data-key="open-reversal"]')].find((b) => b.getClientRects().length > 0)`;
        await p.waitFor(`!!(${ITEM})`);
        await p.clickCenter(await aim(p, ITEM, 'Buka jurnal pembalik item'));
        await waitShowing(w, 'Januari 2027', 'JV-2026-0015-R');
        await expectOpen(w, 'JV-2026-0015-R', '2027-01');
      }
    });
  });

  /* After a change the register reloads while the detail still shows the journal as it was. Its actions
     would act on a journal the page no longer holds, so they wait for the new answer. */
  test(`${stack}: while the register reloads after a change, the journal still shown offers no action`, { skip }, async () => {
    await withPage(targets.url(stack, '?demo=slow'), async (p) => {
      await at(p, 1280, 900, READY);
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      await p.clickCenter('#detail [data-action="post"]');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting JV-2026-0013?'));
      await clickText(p, CONFIRM_BUTTONS, 'Posting JV-2026-0013');
      await p.waitFor(`${TOAST('JV-2026-0013 diposting')} && document.body.innerText.includes('Memuat transaksi…')`, { timeout: 8000 });
      const ACTIONS = `[...document.querySelectorAll('#detail [data-action], #register [aria-label^="Aksi untuk"]')].map((b) => [b.dataset.action ?? b.getAttribute('aria-label'), b.disabled])`;
      const during = await json(p, ACTIONS);
      assert.equal(await p.evalJS(`document.body.innerText.includes('Memuat transaksi…')`), true, 'still reloading when read');
      assert.equal(await detailTitle(p), 'JV-2026-0013', 'the detail keeps the journal while the register reloads');
      assert.ok(during.length > 0, 'the detail shows its actions');
      assert.deepEqual(during.filter(([, disabled]) => !disabled), [], 'no action is enabled while the register reloads');
      await p.waitFor(READY, { timeout: 8000 });
      assert.deepEqual((await json(p, `[...document.querySelectorAll('#detail [data-action]')].map((b) => [b.dataset.action, b.disabled])`)),
        [['reverse', false], ['copy', false]], 'the posted journal offers its actions once the register is back');
      assert.deepEqual(p.errors, []);
    });
  });

  /* Posting from the drawer reloads the register, so the row that opened the drawer leaves the DOM while it is
     open. Closing the drawer must land on the journal's row in the new DOM, which only the page can find. */
  test(`${stack}: after an action re-renders the rows under the drawer, closing it returns focus to the journal's new row (1000)`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1000, 900, READY);
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(DRAWER_OPEN);
      assert.equal(await p.evalJS(`(() => { window.__opener = ${ROW_TR('JV-2026-0013')}; return window.__opener !== undefined; })()`), true);
      await p.clickCenter('#detail [data-action="post"]');
      await p.waitFor(OPEN_DIALOG_TEXT('Posting JV-2026-0013?'));
      await clickText(p, CONFIRM_BUTTONS, 'Posting JV-2026-0013');
      await p.waitFor(`${TOAST('JV-2026-0013 diposting')} && document.querySelector('#detail-status').textContent.trim() === 'Diposting'`, { timeout: 8000 });
      await p.waitFor(READY);
      assert.equal(await p.evalJS(`window.__opener.isConnected`), false, 'the opener row was rendered again while the drawer was open');
      assert.equal(await p.evalJS(DRAWER_OPEN), true, 'the drawer stays open on the posted journal');
      await p.pressKey('Escape');
      await p.waitFor(`!document.querySelector('dialog[open]')`);
      /* The drawer's close event moves focus to the new row, and a dialog fires close a task after it shuts. */
      const onRow = await p.waitFor(`document.activeElement === ${ROW_TR('JV-2026-0013')}`).then(() => true, () => false);
      assert.equal(onRow, true,
        `focus is on the journal's row in the new DOM, not on ${await p.evalJS(`document.activeElement?.outerHTML.slice(0, 80) ?? 'nothing'`)}`);
      assert.deepEqual(p.errors, []);
    });
  });
}

/* ---- Vanilla only: the demo bar, and the page as an app holds it after copying (plan Task 7) ---- */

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
      /* kitDefault reads the first, light, value of a token; a desktop set to Dark would apply the dark one. */
      await p.setColorScheme('light');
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
      await p.waitFor(`document.documentElement.dataset.theme === 'dark'`, { timeout: 10000 });
      assert.equal(await p.evalJS(`[...document.querySelectorAll('[data-demo] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).includes('Gelap')`), true,
        'the theme survives the reload, and the Gelap chip shows it');
      await p.waitFor(`document.querySelector('#register-state')?.textContent.includes('Belum ada transaksi di Desember 2026')`, { timeout: 10000 });
      assert.equal(await p.evalJS(`[...document.querySelectorAll('[data-demo] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).includes('Kosong')`), true,
        'the bar shows which parameters are active');
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack}: the bar keeps the skip link the first tab stop and the shell inside the viewport`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 1280, 900, READY);
      await p.pressKey('Tab');
      assert.equal(await p.evalJS(`document.activeElement?.classList.contains('fdy-skip')`), true, 'the first Tab lands on the skip link');
      const RECTS = `(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: b.height }; };
        return { bar: r('[data-demo]'), top: r('.fdy-app__topbar'), nav: r('.fdy-bottomnav'), vh: innerHeight }; })()`;
      let m = await json(p, RECTS);
      assert.ok(m.top.top >= m.bar.bottom - 0.5, `the topbar sits below the bar at 1280 (${JSON.stringify(m)})`);
      await p.setViewport(390, 844);
      await p.waitFor(`window.matchMedia('(max-width: 720.98px)').matches`);
      await p.waitFor(READY);
      m = await json(p, RECTS);
      assert.ok(m.top.top >= m.bar.bottom - 0.5, `the topbar sits below the bar at 390 (${JSON.stringify(m)})`);
      assert.ok(m.nav.h > 0 && m.nav.bottom <= m.vh + 0.5 && m.nav.top >= 0, `the bottom nav is inside the viewport at 390 (${JSON.stringify(m)})`);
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
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app > .fdy-skip:first-child') !== null`), true, 'the skip link stays the first child of .fdy-app');
      await clickRow(p, 'JV-2026-0013');
      await p.waitFor(`document.querySelector('#detail-title')?.textContent.trim() === 'JV-2026-0013'`);
      assert.deepEqual(p.errors, [], `errors at ${w}px`);
    }
  });
});
