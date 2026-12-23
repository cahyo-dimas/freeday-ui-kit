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

  /** Journal `number`, whatever its period: a reversal link may name a journal dated in another month than the
   *  register shown. Same latency as loadRegister; throws when no journal has that number. */
  async function findJournal(number, signal) {
    await wait(demo === 'slow' ? SLOW_MS : LATENCY_MS, signal);
    return journalOf(number);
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
    loadRegister: loadRegister, findJournal: findJournal, saveJournal: saveJournal, postJournal: postJournal,
    deleteJournal: deleteJournal, reverseJournal: reverseJournal
  });
})();
