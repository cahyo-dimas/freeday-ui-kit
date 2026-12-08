<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch, type Ref } from 'vue';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's popover panel (freeday-popover.js, #129). The enhancer owns the
// behaviour (focus, Escape, outside press, Tab out); this renders its markup, cancels every request
// and reports the boolean through v-model:open, then applies the app's answer with
// FreedayPopover.open/close. Needs `import '@cahyo-dimas/freeday'` once at app entry.

interface FreedayPopoverApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  /** aria-label for the trigger; required in practice when the trigger shows an avatar or an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the panel is open closes the panel and reports false. */
  triggerDisabled?: boolean;
}>(), { triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start', triggerDisabled: false });

const emit = defineEmits<{ 'update:open': [open: boolean] }>();
defineSlots<{ trigger?: () => unknown; default?: () => unknown }>();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const panelId: string = `fdy-popover-${useId()}`;
const titleId: string = `${panelId}-title`;

function kit(): FreedayPopoverApi {
  const found = (window as unknown as { FreedayPopover?: Partial<FreedayPopoverApi> }).FreedayPopover;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyPopover: window.FreedayPopover.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayPopoverApi;
}
function apply(open: boolean): void {
  const el = root.value;
  if (el === null) return;
  if (open) kit().open(el); else kit().close(el);
}
function onOpenRequest(e: Event): void { e.preventDefault(); emit('update:open', true); }
function onCloseRequest(e: Event): void { e.preventDefault(); emit('update:open', false); }

/* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
onMounted((): void => {
  const el = root.value;
  if (el === null) return;
  if (!kit().init(el)) {
    throw new TypeError('FdyPopover: the popover markup was not bound; the root has no trigger or panel.');
  }
  if (props.open) apply(true);
});
watch((): boolean => props.open, apply, { flush: 'post' });
/* A disabled trigger cannot take focus back, so a panel left open would be stranded behind it: close
   it and report false. Only the turn counts. */
watch((): boolean => props.triggerDisabled, (disabled: boolean): void => {
  if (disabled && props.open) {
    apply(false);
    emit('update:open', false);
  }
}, { flush: 'post' });
onBeforeUnmount((): void => apply(false));
</script>

<template>
  <div ref="root" data-fdy-popover @fdy-popover-open="onOpenRequest" @fdy-popover-close="onCloseRequest">
    <button :class="triggerClass" type="button" aria-haspopup="dialog" aria-expanded="false"
            :aria-controls="panelId" :aria-label="triggerLabel" :disabled="triggerDisabled"><slot name="trigger" /></button>
    <div :class="align === 'end' ? 'fdy-popover fdy-popover--end' : 'fdy-popover'" :id="panelId"
         role="dialog" :aria-labelledby="titleId" hidden>
      <div class="fdy-popover__header"><h2 class="fdy-popover__title" :id="titleId">{{ title }}</h2></div>
      <slot />
    </div>
  </div>
</template>
