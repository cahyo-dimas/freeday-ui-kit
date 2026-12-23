<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useId, watch, type ComputedRef, type Ref, ref } from 'vue';

// A controlled Vue wrapper over freeday's `.fdy-modal` native <dialog> (src/components/modal.css).
// The kit styles the dialog but nothing drives it; every consumer re-derives the same imperative
// glue to reconcile a reactive `open` boolean with a DOM element whose open/close is a method call.
// This writes that glue once: showModal()/close() guarded against the already-open/closed cases
// (showModal() on an open dialog throws), @cancel.prevent so Esc routes through app state instead of
// closing the DOM behind its back, and backdrop-click detection via `event.target === dialogEl`.
// Native <dialog> already provides the focus trap, focus restore, top-layer stacking and inert
// background, the wrapper only avoids breaking them. `dismissible` (default true) gates Esc + backdrop.

// dismissible MUST go through withDefaults: Vue's boolean-cast gives an omitted Boolean prop
// `false`, not `undefined`, so a bare `props.dismissible !== false` would make an un-annotated
// modal non-dismissible (no Esc, no backdrop, no close button), the opposite of the default.
const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  /* 'cfl' is the width the choose-from-list dialog uses (46rem). It was reachable from the CSS
     and from nowhere else until #053: FdyCfl sets the class itself, so the gap only ever showed up
     when an app built its own dialog at that width and had to hand-write the class. */
  size?: 'sm' | 'md' | 'lg' | 'wide' | 'cfl';
  dismissible?: boolean;
  /** aria-label for the × button. Default 'Close'. Blazor has had `CloseLabel` since it
   *  shipped; these two hard-coded the string, so a non-English app could not rename it. */
  closeLabel?: string;
}>(), { dismissible: true });

const emit = defineEmits<{
  close: [];
}>();

const dialogEl: Ref<HTMLDialogElement | null> = ref(null);
const titleId: string = `${useId()}-title`;
const dismissible: ComputedRef<boolean> = computed((): boolean => props.dismissible !== false);
const modalClass: ComputedRef<string> = computed((): string =>
  props.size !== undefined ? `fdy-modal fdy-modal--${props.size}` : 'fdy-modal',
);

// Reconcile the reactive `open` with the dialog's method-driven state. Both guards matter:
// showModal() on an already-open dialog throws; close() on a closed one is a no-op but kept symmetric.
function sync(open: boolean): void {
  const el: HTMLDialogElement | null = dialogEl.value;
  if (el === null) return;
  if (open && !el.open) el.showModal();
  else if (!open && el.open) el.close();
}
watch((): boolean => props.open, sync, { flush: 'post' });
onMounted((): void => sync(props.open));

// Esc fires `cancel`; .prevent stops the native close so app state stays the single source of truth.
function onCancel(): void {
  if (dismissible.value) emit('close');
}
/* Escape is handled on keydown, not only through `cancel`. Chrome honours a prevented `cancel` once
   per user activation, so an app that keeps `open` true (a form asking "discard the change?") lost
   the dialog on the second Escape. A cancelled keydown never starts the close request, so the close
   watcher does not run. `cancel` and `close` stay as the backstop for close requests that are not
   a keydown.
   An inner widget keeps an Escape it uses (WAI-ARIA APG). The listener sits on window, in the bubble
   phase, so the popover enhancer's document handler has decided first; a key it or any other widget
   consumed (defaultPrevented) is left alone. And the key must come from inside this dialog and not
   from a nested one: a choose-from-list renders its <dialog> inline and leaves Escape to that
   dialog's own cancel. */
function onKeydown(e: KeyboardEvent): void {
  const el: HTMLDialogElement | null = dialogEl.value;
  if (e.key !== 'Escape' || e.defaultPrevented || el === null || !el.open) return;
  if (!(e.target instanceof Element) || e.target.closest('dialog') !== el) return;
  e.preventDefault();
  if (dismissible.value) emit('close');
}
onMounted((): void => window.addEventListener('keydown', onKeydown));
onBeforeUnmount((): void => window.removeEventListener('keydown', onKeydown));
// The ::backdrop is not a separate element, a click whose target is the dialog box itself (not its
// content) is a backdrop click.
/* The dialog closed while the app still says open. Chrome's close watcher honours a prevented
   `cancel` once per user activation, so a second Escape with no click between closes the dialog
   regardless. Left alone, the app held open=true over a closed dialog and could not reopen it, since
   the value never changed. A dismissible modal reports the close; one that may not be dismissed is
   shown again, because that is what dismissible=false promises. */
function onClose(): void {
  const el: HTMLDialogElement | null = dialogEl.value;
  if (!props.open || el === null) return;
  if (dismissible.value) emit('close');
  else el.showModal();
}
function onClick(e: MouseEvent): void {
  if (dismissible.value && e.target === dialogEl.value) emit('close');
}
</script>

<template>
  <dialog
    ref="dialogEl"
    :class="modalClass"
    :aria-labelledby="titleId"
    @cancel.prevent="onCancel"
    @close="onClose"
    @click="onClick"
  >
    <div class="fdy-modal__header">
      <h3 :id="titleId" class="fdy-modal__title">
        <slot name="title">{{ title }}</slot>
      </h3>
      <button v-if="dismissible" class="fdy-modal__close" type="button" :aria-label="closeLabel ?? 'Close'" @click="$emit('close')">&times;</button>
    </div>

    <div class="fdy-modal__body">
      <slot />
    </div>

    <div v-if="$slots.footer" class="fdy-modal__footer">
      <slot name="footer" />
    </div>
  </dialog>
</template>
