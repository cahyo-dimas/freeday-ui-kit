/* ledger: the focus and scroll moves the Blazor page cannot make from C#, because the register rows are the
   table component's markup. A table row is found by the text of its No. cell (spec §9.3), a list row by its
   data-number; whichever is shown counts. The drawer's opener (the row that opened it) is kept here. */
window.ledgerFocus = (function () {
  var opener = null;

  function byId(id) {
    var el = document.getElementById(id);
    if (el === null) throw new Error('ledgerFocus: no element #' + id);
    return el;
  }
  /* The visible register row of journal `number`, or null. */
  function rowFor(number) {
    var rows = Array.prototype.slice.call(document.querySelectorAll('#register tbody tr')).filter(function (r) {
      return r.children[1] !== undefined && r.children[1].textContent.trim() === number;
    }).concat(Array.prototype.slice.call(document.querySelectorAll('#register-list .fdy-list__row[data-number]')).filter(function (r) {
      return r.getAttribute('data-number') === number;
    }));
    for (var i = 0; i < rows.length; i++) if (rows[i].getClientRects().length > 0) return rows[i];
    return null;
  }

  return {
    /* Focus the first element matching `selector`: false when there is none. */
    first: function (selector) {
      var el = document.querySelector(selector);
      if (el === null) return false;
      el.focus();
      return true;
    },
    main: function () { byId('main').focus(); },
    /* The open journal's title, or #main when the detail shows none. */
    title: function () {
      var t = document.getElementById('detail-title');
      (t === null ? byId('main') : t).focus();
    },
    /* The row of journal `number` opens the drawer: it is where focus goes back if the journal has no row then. */
    keepOpener: function (number) { opener = rowFor(number); },
    dropOpener: function () { opener = null; },
    /* The drawer closed: focus journal `number`'s row (it may be a new element after a reload), failing that
       the opener if it is still in the page, failing that #main. `number` is null when nothing is selected. */
    afterDrawer: function (number) {
      var row = number === null ? null : rowFor(number);
      var back = row !== null ? row : opener !== null && opener.isConnected ? opener : null;
      opener = null;
      (back === null ? byId('main') : back).focus();
    },
    /* After a change: bring journal `number`'s row into view. True when focus fell to the body, because the
       change took the focused element away. */
    reveal: function (number) {
      var row = number === null ? null : rowFor(number);
      if (row !== null) row.scrollIntoView({ block: 'nearest' });
      var f = document.activeElement;
      return f === null || f === document.body;
    },
    /* Focus the open journal's title when it is rendered, else journal `number`'s row, else #main. */
    titleOrRow: function (number) {
      var t = document.getElementById('detail-title');
      var row = rowFor(number);
      (t !== null ? t : row !== null ? row : byId('main')).focus();
    },
    /* Focus journal `number`'s row, else #main. */
    rowOrMain: function (number) {
      var row = rowFor(number);
      (row === null ? byId('main') : row).focus();
    }
  };
})();
