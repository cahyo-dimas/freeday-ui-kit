// A Vue app on FdyResizer (#150): a left-edge handle (#rz, accent) beside a pane (#rz-pane) bound with
// v-model:size, bounds 200 and 400 (window.rz.setMax changes the maximum), and a second handle
// (#rz-bad) on a top edge whose props turn invalid on demand (window.rz.setBad) to prove each throws.
import { createApp, h, ref } from 'vue';
import { FdyResizer } from '../../adapters/vue/index.js';

const size = ref(undefined);
const max = ref(400);
const bad = ref('none');
const shown = ref(true);
window.rz = {
  reported: [], errors: [], clicks: 0,
  setShown: (v) => { shown.value = v; },
  setSize: (v) => { size.value = v; },
  setMax: (v) => { max.value = v; },
  setBad: (v) => { bad.value = v; },
};

const BAD = {
  none: { controls: 'rz-bad-pane', edge: 'top', property: '--bad-h' },
  controls: { controls: '', edge: 'top', property: '--bad-h' },
  edge: { controls: 'rz-bad-pane', edge: 'middle', property: '--bad-h' },
  property: { controls: 'rz-bad-pane', edge: 'top', property: 'bad-h' },
};

const app = createApp({
  setup() {
    return () => h('div', null, [
      h('button', { id: 'rz-probe', type: 'button', onClick: () => { window.rz.clicks += 1; } }, 'Probe'),
      shown.value ? h('div', { id: 'rz-split', class: 'split' }, [
        h('div', { class: 'pane-main' }, 'Chat'),
        h(FdyResizer, {
          id: 'rz', controls: 'rz-pane', edge: 'left', property: '--rz-w', min: 200, max: max.value, size: size.value, accent: true,
          'data-fdy-text-resize-placed': 'Width {px}.',
          'onUpdate:size': (v) => { window.rz.reported.push(v === undefined ? 'undefined' : v); size.value = v; },
        }),
        h('aside', { id: 'rz-pane' }, 'Pane'),
      ]) : null,
      h('div', { id: 'rz-bad-split', class: 'split split--col' }, [
        h(FdyResizer, { id: 'rz-bad', ...BAD[bad.value] }),
        h('section', { id: 'rz-bad-pane' }, 'Bad pane'),
      ]),
    ]);
  },
});
app.config.errorHandler = (err) => { window.rz.errors.push(String(err && err.message)); };
app.mount('#app');
