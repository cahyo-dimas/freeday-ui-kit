// A Vue app on a raw [data-fdy-number] group whose input is bound to component state (#153). Buttons outside the
// group set the state from code; useFreeday hydrates the group the documented way.
import { createApp, defineComponent, h, ref } from 'vue';
import { useFreeday } from '../../adapters/vue/useFreeday.js';

const App = defineComponent({
  setup() {
    const root = ref(null);
    const amount = ref(0);
    useFreeday(root);
    const set = (value) => () => { amount.value = value; };
    return () => h('div', { ref: root }, [
      h('div', { class: 'fdy-input-group', id: 'grp', 'data-fdy-number': '' }, [
        h('button', { type: 'button', class: 'fdy-input-group__btn', 'data-fdy-number-step': '-1', tabindex: '-1', 'aria-label': 'Kurangi' }, '−'),
        h('input', {
          id: 'num', class: 'fdy-input', type: 'number', min: '0', max: '10', step: '1', 'aria-label': 'Jumlah',
          value: amount.value,
          onInput: (e) => { amount.value = Number(e.target.value); },
        }),
        h('button', { type: 'button', class: 'fdy-input-group__btn', 'data-fdy-number-step': '1', tabindex: '-1', 'aria-label': 'Tambah' }, '+'),
      ]),
      h('button', { id: 'set3', type: 'button', onClick: set(3) }, 'Set 3'),
      h('button', { id: 'set0', type: 'button', onClick: set(0) }, 'Set 0'),
      h('button', { id: 'set10', type: 'button', onClick: set(10) }, 'Set 10'),
    ]);
  },
});

createApp(App).mount('#app');
