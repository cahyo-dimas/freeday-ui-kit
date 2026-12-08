<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch, type ComputedRef, type Ref } from 'vue';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour (keys,
// focus, outside click); this renders the markup from `items`, cancels every request except a close
// for `tab` (the enhancer applies that one so focus leaves naturally), reports each through
// v-model:open and `select`, and applies the app's answer with FreedayMenu.open/close.
// Needs `import '@cahyo-dimas/freeday'` once at app entry.

/** An item the menu can act on: an action (the default), a radio or a checkbox. */
export interface FdyMenuEntry {
  key: string;
  label: string;
  kind?: 'action' | 'radio' | 'checkbox';
  /** Radios and checkboxes: whether it is checked. The app owns it and updates `items` on `select`. */
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}
/** One row of the menu: an item or a separator. */
export type FdyMenuItem = FdyMenuEntry | { separator: true };

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }
type MenuRow = { id: string; kind: 'separator' } | { id: string; kind: 'entry'; entry: FdyMenuEntry };

const props = withDefaults(defineProps<{
  open: boolean;
  items: FdyMenuItem[];
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
}>(), { triggerLabel: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });

const emit = defineEmits<{ 'update:open': [open: boolean]; select: [key: string] }>();
defineSlots<{ trigger?: () => unknown; item?: (scope: { item: FdyMenuEntry }) => unknown }>();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const menuId: string = `fdy-menu-${useId()}`;
const triggerId: string = `${menuId}-trigger`;

/* The keys identify items to the app and to Vue, so a repeat is a bug in `items`. */
function assertUniqueKeys(items: FdyMenuItem[]): void {
  const seen: Set<string> = new Set<string>();
  for (const item of items) {
    if ('separator' in item) continue;
    if (seen.has(item.key)) throw new Error(`FdyMenu: duplicate item key "${item.key}". Every item needs its own key.`);
    seen.add(item.key);
  }
}

const rows: ComputedRef<MenuRow[]> = computed((): MenuRow[] => (assertUniqueKeys(props.items), props.items).map((item: FdyMenuItem, index: number): MenuRow =>
  ('separator' in item) ? { id: `sep-${index}`, kind: 'separator' } : { id: `item-${item.key}`, kind: 'entry', entry: item }));

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}

function kit(): FreedayMenuApi {
  const found = (window as unknown as { FreedayMenu?: Partial<FreedayMenuApi> }).FreedayMenu;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyMenu: window.FreedayMenu.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayMenuApi;
}
function apply(open: boolean): void {
  const el = root.value;
  if (el === null) return;
  if (open) kit().open(el); else kit().close(el);
}
/* The requests bubble, so a raw menu nested in an item slot reaches this root too: only answer
   events dispatched on the root itself. */
function isOwn(e: Event): boolean { return e.target === root.value; }
/* A request for the value the app already holds changes no model, so nothing would re-apply it
   (a menu hidden behind the app's back, as <KeepAlive> can do): apply it directly. */
function onOpenRequest(e: Event): void {
  if (!isOwn(e)) return;
  e.preventDefault();
  emit('update:open', true);
  if (props.open) apply(true);
}
/* Tab is not cancelled: the enhancer hides the menu without moving focus, so the browser's Tab
   leaves from the item. The app's `false` then finds the menu closed and moves nothing. */
function onCloseRequest(e: Event): void {
  if (!isOwn(e)) return;
  const reason: string = (e as CustomEvent<{ reason: string }>).detail.reason;
  if (reason === 'tab') {
    emit('update:open', false);
    return;
  }
  e.preventDefault();
  emit('update:open', false);
  if (!props.open) apply(false);
}
/* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps the
   menu open, so its item gets focus back; anything else asks to close. */
function onSelect(e: Event): void {
  if (!isOwn(e)) return;
  e.preventDefault();
  const detail: MenuSelectDetail = (e as CustomEvent<MenuSelectDetail>).detail;
  const key: string | undefined = detail.item.dataset.key;
  if (key === undefined) {
    throw new TypeError('FdyMenu: the chosen item has no data-key; the item slot must render inside the item button.');
  }
  emit('select', key);
  if (detail.role === 'menuitemcheckbox') detail.item.focus();
  else emit('update:open', false);
}

/* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
onMounted((): void => {
  const el = root.value;
  if (el === null) return;
  if (!kit().init(el)) {
    throw new TypeError('FdyMenu: the menu markup was not bound; the root has no trigger or list.');
  }
  if (props.open) apply(true);
});
watch((): boolean => props.open, apply, { flush: 'post' });
onBeforeUnmount((): void => apply(false));
</script>

<template>
  <div ref="root" class="fdy-menu-wrap" data-fdy-menu
       @fdy-menu-open="onOpenRequest" @fdy-menu-close="onCloseRequest" @fdy-menu-select="onSelect">
    <button :id="triggerId" :class="triggerClass" type="button" aria-haspopup="menu" aria-expanded="false"
            :aria-controls="menuId" :aria-label="triggerLabel"><slot name="trigger" /></button>
    <ul :id="menuId" :class="align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'" role="menu"
        :aria-labelledby="triggerId" hidden>
      <li v-for="row in rows" :key="row.id" role="none">
        <hr v-if="row.kind === 'separator'" class="fdy-menu__sep">
        <button v-else type="button" tabindex="-1" :data-key="row.entry.key"
                :class="row.entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item'"
                :role="roleOf(row.entry)" :aria-checked="checkedOf(row.entry)" :disabled="row.entry.disabled === true">
          <slot name="item" :item="row.entry">{{ row.entry.label }}</slot>
        </button>
      </li>
    </ul>
  </div>
</template>
