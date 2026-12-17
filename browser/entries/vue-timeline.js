// A Vue app on FdyTimeline for browser/timeline-wrappers.mjs. #wl filters in the browser, pages with loadMore and shows
// details for payments, so its DOM can be compared with #raw. #wr filters through `filter` and overrides one text.
import { createApp, h, ref } from 'vue';
import { FdyTimeline } from '../../adapters/vue/index.js';
import { PAGE1, TYPES, makeProbe, pending, recordResolves, renderRaw } from './timeline-events.js';

const events = ref(PAGE1);
const remoteEvents = ref(PAGE1);
const hasMore = ref(true);
const types = ref(TYPES);
const remoteTypes = ref(TYPES);
const selected = ref(TYPES.map((t) => t.value));

window.tl = {
  ...makeProbe(),
  setSelected: (next) => { selected.value = next; },
  rename: (key, title) => { events.value = events.value.map((e) => (e.key === key ? { ...e, title } : e)); },
  relabel: (suffix) => { types.value = TYPES.map((t) => ({ value: t.value, label: t.label + suffix })); },
  dropRemoteType: (value) => {
    remoteTypes.value = remoteTypes.value.filter((t) => t.value !== value);
    remoteEvents.value = remoteEvents.value.filter((e) => e.type !== value);
  },
};
recordResolves();

const loadMore = () => pending('loadMore', [], (page) => {
  if (page.events.length > 0) events.value = [...events.value, ...page.events];
  hasMore.value = page.hasMore;
});
const filter = (next, signal) => {
  window.tl.signals.push(signal);
  return pending('filter', [next], (page) => { remoteEvents.value = page.events; });
};

const app = createApp({
  setup() {
    return () => h('div', { class: 'stack' }, [
      h(FdyTimeline, {
        id: 'wl', events: events.value, types: types.value, today: '2026-12-15', hasMore: hasMore.value, loadMore,
        hasDetails: (ev) => ev.type === 'payment', selected: selected.value,
        'onUpdate:selected': (next) => { window.tl.applied.push(next); selected.value = next; },
      }, { details: ({ event }) => h('p', { class: 'detail' }, 'Ref ' + event.key) }),
      h(FdyTimeline, {
        id: 'wr', events: remoteEvents.value, types: remoteTypes.value, today: '2026-12-15', filterMode: 'remote', filter,
        'data-fdy-text-timeline-no-match': 'No match here',
      }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.reports.push(err.name + ': ' + err.message); };
app.mount('#app');
renderRaw();
