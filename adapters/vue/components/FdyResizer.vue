<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import {
  RESIZER_MAX,
  RESIZER_MIN,
  assertResizerProps,
  bindPaneResizer,
  clampWidth,
  orientationOf,
  paneOf,
  paneSize,
  syncPaneResizer,
  writeSize,
} from '../../core/resizer.js';
import type { FdyPaneConfig, FdyResizerEdge } from '../../core/resizer.js';

// A Vue wrapper for a pane resize handle (#150). It renders the handle only, without the raw hook
// (a page-wide useFreeday() would otherwise bind freeday-resizer.js to it as a second owner), and
// drives it through adapters/core/resizer.js, which follows the raw enhancer's rules. The size is
// written as `property` on the handle's parent and reported through v-model:size when it settles.

const props = withDefaults(defineProps<{
  /** The id of the pane the handle resizes. */
  controls: string;
  /** The pane edge the handle sits on: left and right split vertically, top and bottom horizontally. */
  edge: FdyResizerEdge;
  /** The custom property the size is written to, on the handle's parent. Starts with --. */
  property: string;
  min?: number;
  max?: number;
  /** The size in px; undefined is the stylesheet's default. Bind v-model:size to keep it. */
  size?: number;
  /** The handle's accessible name. */
  label?: string;
  /** Adds fdy-resizer--accent: a primary-strong line and focus ring over a primary-soft band. */
  accent?: boolean;
}>(), { min: RESIZER_MIN, max: RESIZER_MAX, size: undefined, label: 'Resize panel', accent: false });

const emit = defineEmits<{ 'update:size': [size: number | undefined] }>();

const handle: Ref<HTMLElement | null> = ref(null);
let unbind: (() => void) | null = null;

/* Checked on every render, so props that turn invalid later throw too. */
const orientation: ComputedRef<'vertical' | 'horizontal'> = computed((): 'vertical' | 'horizontal' => {
  assertResizerProps(props);
  return orientationOf(props.edge);
});

/* Read fresh on every use, so a changed prop applies without rebinding. */
function config(): FdyPaneConfig {
  return {
    edge: props.edge,
    property: props.property,
    bounds: { min: props.min, max: props.max },
    measure: (): number => paneSize(paneOf(props.controls), props.edge),
  };
}

/* A stored size. A clamp the app did not ask for is reported back, so the app's copy follows. */
function applySize(): void {
  const el: HTMLElement | null = handle.value;
  if (el === null) return;
  const c: FdyPaneConfig = config();
  if (props.size === undefined) {
    writeSize(el, c.property, null);
  } else {
    const size: number = clampWidth(props.size, c.bounds);
    writeSize(el, c.property, size);
    if (size !== props.size) emit('update:size', size);
  }
  syncPaneResizer(el, c);
}

onMounted((): void => {
  const el: HTMLElement | null = handle.value;
  if (el === null) return;
  unbind = bindPaneResizer(el, {
    config,
    onChange: (size: number | null): void => emit('update:size', size === null ? undefined : size),
    onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
    textRoot: el,
  });
  applySize();
});
watch((): number | undefined => props.size, applySize, { flush: 'post' });
watch([(): number => props.min, (): number => props.max], (): void => {
  const el: HTMLElement | null = handle.value;
  if (el !== null) syncPaneResizer(el, config());
}, { flush: 'post' });
onBeforeUnmount((): void => {
  if (unbind !== null) unbind();
});
</script>

<template>
  <div ref="handle" :class="accent ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'" role="separator" tabindex="0"
       :aria-orientation="orientation" :aria-controls="controls" :aria-label="label" :data-fdy-resizer-edge="edge"></div>
</template>
