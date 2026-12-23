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
      assert.equal(await p.evalJS(`(() => { const r = document.querySelector('#register tbody tr[data-number="JV-2026-0008"]'); r.focus(); return document.activeElement === r; })()`), true);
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

  test(`${stack}: on a phone the drawer closes with Escape and focus returns to the row`, { skip }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      await at(p, 390, 844, READY);
      await clickRow(p, 'JV-2026-0007');
      await p.waitFor(DRAWER_OPEN);
      assert.equal(await rowCurrent(p, 'JV-2026-0007'), 'true');
      await p.pressKey('Escape');
      await p.waitFor(`!document.querySelector('dialog[open]')`);
      assert.equal(await p.evalJS(`(() => { const a = document.activeElement; return a !== null && a.closest('#register-list') !== null && a.textContent.includes('JV-2026-0007'); })()`), true,
        'focus is back on the row that opened the drawer');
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
