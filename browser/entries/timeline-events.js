// The events, the raw feed and the probe both timeline wrapper fixtures share, so browser/timeline-wrappers.mjs runs
// one suite on Vue and React. window.tl: calls and deferred (one per loadMore or filter call, settled by the suite with
// deferred[i].resolve(page) or reject(err)), signals (each filter call's AbortSignal), drawnAtResolve ("<id>:<items in
// the DOM>" when a wrapper's loadMore promise resolves to the kit), applied (each selection the wrapper reported),
// page2, and the setters each entry adds (setSelected, rename, relabel, dropRemoteType).
export const TYPES = [
  { value: 'payment', label: 'Payment' },
  { value: 'status', label: 'Status' },
  { value: 'note', label: 'Note' },
];
export const PAGE1 = [
  { key: 'p1', at: '2026-12-15T09:12', type: 'payment', title: 'Payment received', text: 'INV-1042 by bank transfer.', level: 'success' },
  { key: 's1', at: '2026-12-15T08:30', type: 'status', title: 'Order shipped' },
  { key: 'n1', at: '2026-12-14T16:05', type: 'note', title: 'Note added', text: 'Customer asked for a call.' },
  { key: 's2', at: '2026-12-14T10:00', type: 'status', title: 'Order packed', level: 'muted' },
  { key: 'p0', at: '2026-12-10T13:45', type: 'payment', title: 'Deposit received', level: 'success' },
];
export const PAGE2 = [
  { key: 's0', at: '2026-12-08T11:00', type: 'status', title: 'Order confirmed' },
  { key: 'n0', at: '2026-12-01T09:00', type: 'note', title: 'Order created' },
];

export function makeProbe() {
  return { calls: [], deferred: [], signals: [], drawnAtResolve: [], applied: [], page2: PAGE2 };
}

/** A promise the suite settles: deferred[i].resolve(page) hands page to apply (the app's state change), then resolves. */
export function pending(fn, args, apply) {
  window.tl.calls.push({ fn, args });
  return new Promise((resolve, reject) => {
    window.tl.deferred.push({ resolve: (page) => { apply(page); resolve(); }, reject });
  });
}

/** Records how many items a wrapper feed holds at the moment its loadMore promise resolves to the kit. Call before
 *  mounting: the wrappers read window.FreedayTimeline when they bind. */
export function recordResolves() {
  const init = window.FreedayTimeline.init;
  window.FreedayTimeline.init = (el, calls) => init(el, {
    loadMore: calls.loadMore === null ? null : () => calls.loadMore().then(() => {
      window.tl.drawnAtResolve.push(el.id + ':' + el.querySelectorAll('.fdy-timeline__item').length);
    }),
    onFilter: calls.onFilter,
  });
}

/** #raw: FreedayTimeline.render on the same events and options as #wl, for the markup comparison. */
export function renderRaw() {
  window.FreedayTimeline.render(document.getElementById('raw'), PAGE1, {
    types: TYPES, today: '2026-12-15', hasMore: true, loadMore: () => new Promise(() => undefined),
    hasDetails: (ev) => ev.type === 'payment',
    renderDetails: (ev, el) => {
      const p = document.createElement('p');
      p.className = 'detail';
      p.textContent = 'Ref ' + ev.key;
      el.appendChild(p);
    },
  });
}
