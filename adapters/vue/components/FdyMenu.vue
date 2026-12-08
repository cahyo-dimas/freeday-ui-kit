<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, useSlots, watch, type ComputedRef, type Ref, type Slots } from 'vue';
import { slotShows } from '../slotShows';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour (keys,
// focus, outside click); this renders the markup from `items`, cancels every request except a close
// for `tab` (the enhancer applies that one so focus leaves naturally), reports each through
// v-model:open and `select`, and applies the app's answer with FreedayMenu.open/close. The `header`
// slot and group rows (#149) add markup the enhancer already skips, since neither is an item.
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
/** Items under a label (#149). The label names the group, and the group's radios form one set. */
export interface FdyMenuGroup {
  group: string;
  items: FdyMenuEntry[];
}
/** What `items` takes: an item, a separator or a group. */
export type FdyMenuRow = FdyMenuItem | FdyMenuGroup;

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }
type RenderRow =
  | { id: string; kind: 'separator' }
  | { id: string; kind: 'entry'; entry: FdyMenuEntry }
  | { id: string; kind: 'group'; label: string; labelId: string; entries: FdyMenuEntry[] };
interface ItemAttrs {
  type: 'button';
  tabindex: string;
  'data-key': string;
  class: string;
  role: string;
  'aria-checked': 'true' | 'false' | undefined;
  disabled: boolean;
}

const props = withDefaults(defineProps<{
  open: boolean;
  items: FdyMenuRow[];
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the menu is open closes the menu and reports false. */
  triggerDisabled?: boolean;
}>(), { triggerLabel: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start', triggerDisabled: false });

const emit = defineEmits<{ 'update:open': [open: boolean]; select: [key: string] }>();
defineSlots<{ trigger?: () => unknown; header?: () => unknown; item?: (scope: { item: FdyMenuEntry }) => unknown }>();
const slots: Slots = useSlots();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const menuId: string = `fdy-menu-${useId()}`;
const triggerId: string = `${menuId}-trigger`;
const headerId: string = `${menuId}-header`;

/* The keys identify items to the app and to Vue, so a repeat anywhere, groups included, is a bug in
   `items`. A group holds items only, and its label is what names it to assistive tech. */
function assertValidItems(items: FdyMenuRow[]): void {
  const seen: Set<string> = new Set<string>();
  const claim = (key: string, where: string): void => {
    if (seen.has(key)) throw new Error(`FdyMenu: duplicate item key "${key}"${where}. Every item needs its own key.`);
    seen.add(key);
  };
  items.forEach((row: FdyMenuRow, index: number): void => {
    if ('separator' in row) return;
    if (!('group' in row)) {
      claim(row.key, '');
      return;
    }
    if (row.group.trim() === '') throw new Error(`FdyMenu: the group at row ${index} has an empty label; a group needs a label that names it.`);
    const inner: FdyMenuRow[] = row.items;
    for (const entry of inner) {
      if ('separator' in entry || 'group' in entry) throw new Error(`FdyMenu: group "${row.group}" may hold only items; a separator or a nested group cannot sit inside it.`);
      claim(entry.key, ` in group "${row.group}"`);
    }
  });
}

const rows: ComputedRef<RenderRow[]> = computed((): RenderRow[] => (assertValidItems(props.items), props.items).map((row: FdyMenuRow, index: number): RenderRow => {
  if ('separator' in row) return { id: `sep-${index}`, kind: 'separator' };
  if ('group' in row) return { id: `group-${index}`, kind: 'group', label: row.group, labelId: `${menuId}-group-${index}`, entries: row.items };
  return { id: `item-${row.key}`, kind: 'entry', entry: row };
}));

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}
/* One item button's attributes, shared by top-level and grouped items so both render alike. */
function itemAttrs(entry: FdyMenuEntry): ItemAttrs {
  return {
    type: 'button',
    tabindex: '-1',
    'data-key': entry.key,
    class: entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item',
    role: roleOf(entry),
    'aria-checked': checkedOf(entry),
    disabled: entry.disabled === true,
  };
}
/* A header slot that renders nothing leaves no empty block and no dangling aria-describedby. */
function hasHeader(): boolean {
  return slotShows(slots.header);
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
/* A disabled trigger cannot take focus back, so a menu left open would be stranded behind it: close
   it and report false. Only the turn counts; a menu opened behind a trigger that is already disabled
   is the app's call. */
watch((): boolean => props.triggerDisabled, (disabled: boolean): void => {
  if (disabled && props.open) {
    apply(false);
    emit('update:open', false);
  }
}, { flush: 'post' });
onBeforeUnmount((): void => apply(false));
</script>

<template>
  <div ref="root" class="fdy-menu-wrap" data-fdy-menu
       @fdy-menu-open="onOpenRequest" @fdy-menu-close="onCloseRequest" @fdy-menu-select="onSelect">
    <button :id="triggerId" :class="triggerClass" type="button" aria-haspopup="menu" aria-expanded="false"
            :aria-controls="menuId" :aria-label="triggerLabel" :disabled="triggerDisabled"><slot name="trigger" /></button>
    <ul :id="menuId" :class="align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'" role="menu"
        :aria-labelledby="triggerId" :aria-describedby="hasHeader() ? headerId : undefined" hidden>
      <li v-if="hasHeader()" :id="headerId" role="none" class="fdy-menu__header"><slot name="header" /></li>
      <li v-for="row in rows" :key="row.id" role="none">
        <hr v-if="row.kind === 'separator'" class="fdy-menu__sep">
        <template v-else-if="row.kind === 'group'">
          <span :id="row.labelId" class="fdy-menu__label">{{ row.label }}</span>
          <ul role="group" :aria-labelledby="row.labelId">
            <li v-for="entry in row.entries" :key="`item-${entry.key}`" role="none">
              <button v-bind="itemAttrs(entry)"><slot name="item" :item="entry">{{ entry.label }}</slot></button>
            </li>
          </ul>
        </template>
        <button v-else v-bind="itemAttrs(row.entry)"><slot name="item" :item="row.entry">{{ row.entry.label }}</slot></button>
      </li>
    </ul>
  </div>
</template>
