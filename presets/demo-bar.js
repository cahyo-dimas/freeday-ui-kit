/* Freeday presets: the demo bar (docs/superpowers/specs/2026-12-23-preset-ledger-design.md §8).
 * While it runs, it moves the page's skip link out of .fdy-app to be body's first child; a copied page without this script keeps the skip link in the shell.
 * Shared by every preset page and never copied into an app: when copying a preset, drop this script's tag and
 * the page's one line marked "demo: delete when copying". Loaded in <head> right after the identity link, so
 * identity=off is in place before the page's own code runs.
 *   identity=off   reloads without the identity: link[data-identity] removed, the kit's default axes restored
 *   theme          light / dark / the OS, set in place, no reload; kept in the URL so a reload keeps it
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
  function applyTheme(value) {
    if (value === null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', value);
  }
  function setTheme(value) {
    applyTheme(value);
    history.replaceState(null, '', urlWith('theme', value));
  }
  var theme = params.get('theme');
  if (theme !== null && theme !== 'light' && theme !== 'dark') throw new Error('demo-bar.js: theme must be light or dark, got "' + theme + '"');
  applyTheme(theme);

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
    var body = document.createElement('div');
    body.className = 'fdy-alert__body';
    var title = document.createElement('span');
    title.className = 'fdy-alert__title';
    title.textContent = 'Demo';
    var text = document.createElement('span');
    text.className = 'fdy-alert__text';
    text.textContent = 'Bagian ini tidak ikut disalin ke aplikasi.';
    body.appendChild(title);
    body.appendChild(text);
    GROUPS.forEach(function (group) {
      var row = document.createElement('div');
      row.className = 'fdy-chips';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', group.label);
      group.options.forEach(function (option) { row.appendChild(chip(group, option)); });
      body.appendChild(row);
    });
    bar.appendChild(body);
    // Demo only: lift the skip link out of the shell so the bar, placed right after it, keeps it the first tab stop.
    var skip = document.querySelector('.fdy-app > .fdy-skip');
    if (skip === null) throw new Error('demo-bar.js: the page has no .fdy-app > .fdy-skip');
    document.body.insertBefore(skip, document.body.firstChild);
    skip.after(bar);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
