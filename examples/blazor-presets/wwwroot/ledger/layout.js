/* ledger: tells the page which layout tier it is in. phone = up to breakpoints.nav (the bottom nav and the
   action bar), wide = from breakpoints.lg (the detail beside the register). Calls OnLayout(phone, wide) at
   once and on every change; dispose() stops it. */
window.ledgerLayout = {
  watch: function (dotnet) {
    var phone = window.matchMedia('(max-width: 720.98px)');
    var wide = window.matchMedia('(min-width: 1280px)');
    function send() {
      return dotnet.invokeMethodAsync('OnLayout', phone.matches, wide.matches).catch(function (e) { console.error('ledgerLayout: OnLayout failed', e); });
    }
    phone.addEventListener('change', send);
    wide.addEventListener('change', send);
    send();
    return { dispose: function () { phone.removeEventListener('change', send); wide.removeEventListener('change', send); } };
  }
};
