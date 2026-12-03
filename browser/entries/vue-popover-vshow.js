// #124: an app's own row menu on usePopover, end-aligned against a trigger in the right gutter. One panel
// hides with v-show (the case reported: the directive shows it AFTER usePopover's post watcher, so it was
// measured at width 0 and opened with its LEFT edge on the trigger's right edge), the other with `hidden`.
import { createApp, defineComponent, h, ref, withDirectives, vShow } from 'vue';
import { usePopover } from '../../adapters/vue/usePopover.ts';

const RowMenu = defineComponent({
  props: { id: { type: String, required: true }, vshow: { type: Boolean, required: true } },
  setup(props) {
    const open = ref(false);
    const trigger = ref(null);
    const panel = ref(null);
    usePopover(panel, trigger, open, 'end', false);
    return () => {
      const items = ['Rename', 'Pin', 'Delete'].map((t) => h('li', { role: 'none' }, h('button', { class: 'fdy-menu__item', role: 'menuitem', type: 'button' }, t)));
      const attrs = { ref: panel, id: props.id + 'Panel', popover: 'manual', class: 'fdy-menu fdy-menu--end', role: 'menu' };
      const list = props.vshow ? withDirectives(h('ul', attrs, items), [[vShow, open.value]]) : h('ul', { ...attrs, hidden: !open.value }, items);
      return h('div', { class: 'row' }, [
        h('span', 'A conversation title'),
        h('button', { ref: trigger, id: props.id, class: 'fdy-btn fdy-btn--text', type: 'button', 'aria-label': 'More', onClick: () => { open.value = !open.value; } }, '⋮'),
        list,
      ]);
    };
  },
});

createApp({ render: () => [h(RowMenu, { id: 'vshow', vshow: true }), h(RowMenu, { id: 'hidden', vshow: false })] }).mount('#app');
