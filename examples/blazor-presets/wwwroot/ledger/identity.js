/* ledger: density follows the viewport. Compact on a desk, touch (44px targets) on a phone, switched at the
   width where the shell swaps sidebar for drawer (breakpoints.nav = 721; test/presets.test.mjs ties the
   literal to it). Load it in <head>, after identity.css, so the first paint already has the right size. */
(function () {
  var phone = window.matchMedia('(max-width: 720.98px)');
  function apply() { document.documentElement.setAttribute('data-density', phone.matches ? 'touch' : 'compact'); }
  apply();
  phone.addEventListener('change', apply);
})();
