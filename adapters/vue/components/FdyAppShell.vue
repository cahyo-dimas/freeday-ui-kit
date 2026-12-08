<script setup lang="ts">
import {
  Comment, Fragment, Text, computed, onBeforeUnmount, onMounted, ref, useId, useSlots, watch,
  type ComputedRef, type Ref, type Slots, type VNode,
} from 'vue';
import {
  NAV_QUERY,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  applyShellState,
  bindResizer,
  clampWidth,
  focusPanel,
  restoreFocus,
  syncResizer,
  toggleFrom,
  trapTab,
  watchParts,
  writeSidebarWidth,
} from '../../core/app-shell.js';
import type { FdyWidthBounds } from '../../core/app-shell.js';

// A Vue wrapper over freeday's `.fdy-app` shell (src/components/app-shell.css) that ships the
// behaviour the CSS cannot: Escape, backdrop, focus into the panel and back, `inert`, and a Tab
// trap. The DOM work lives in adapters/core/app-shell.js so this component, its React twin and the
// Blazor bridge cannot drift into three different focus traps.
//
// ONE model: `navOpen` means "the nav is visible to the reader". The two state classes are the
// kit's business, above the nav breakpoint a hidden nav is `--nav-collapsed`, below it a visible
// nav is `--nav-open`, so an app never reasons about the viewport to answer a question about its
// own UI.
//
// Leave `navOpen` unbound and the component keeps its own: visible on a wide viewport, hidden on a
// narrow one, which is the right default and one an app cannot express in a single initial value.
// Bind it (`v-model:navOpen`) when the app wants to drive it, a menu item, a persisted preference.

const props = withDefaults(defineProps<{
  navOpen?: boolean;
  /** The topbar's `<h1>`. Empty (the default) with no `title` slot renders no heading, for a topbar that carries a breadcrumb (#146). */
  title?: string;
  toggleLabel?: string;
  /**
   * How a VISIBLE nav sits on a wide viewport: `push` (default) makes it a column that displaces
   * the content, `overlay` floats it over the page with a backdrop. Below the nav breakpoint it is
   * ignored — the nav is off-canvas there by definition, so there is nothing to choose.
   */
  navMode?: 'push' | 'overlay';
  /** `false` renders no topbar and marks the root `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (#146). */
  showTopbar?: boolean;
  /** `<main>` without padding and without a share of the page scroll, for a screen that scrolls inside itself (#146). */
  mainFlush?: boolean;
  /** A drag handle on the sidebar's edge: pointer, arrow keys (16px), Home and End (the bounds), double-click (the stylesheet's default) (#146). */
  resizable?: boolean;
  /** The narrowest the handle makes the sidebar, in px. */
  sidebarMin?: number;
  /** The widest the handle makes the sidebar, in px. */
  sidebarMax?: number;
  /** The width in px; `undefined` is the stylesheet's default. Bind `v-model:sidebarWidth` to store it: the kit reports a width when it settles and stores none itself. */
  sidebarWidth?: number;
  /** The handle's accessible name. */
  resizeLabel?: string;
}>(), {
  navOpen: undefined, title: '', toggleLabel: 'Toggle navigation', navMode: 'push', showTopbar: true, mainFlush: false,
  resizable: false, sidebarMin: SIDEBAR_MIN, sidebarMax: SIDEBAR_MAX, sidebarWidth: undefined, resizeLabel: 'Resize navigation',
});

const emit = defineEmits<{
  'update:navOpen': [boolean];
  'update:sidebarWidth': [width: number | undefined];
}>();

const slots: Slots = useSlots();

/* A vnode that shows something: not a comment (what `v-if="false"` compiles to), not whitespace, and
   a fragment counts through its children. */
function vnodeShows(vnode: VNode): boolean {
  if (vnode.type === Comment) return false;
  if (vnode.type === Text) return typeof vnode.children === 'string' && vnode.children.trim() !== '';
  if (vnode.type === Fragment) return Array.isArray(vnode.children) && (vnode.children as VNode[]).some(vnodeShows);
  return true;
}

/* A slot that is present but renders nothing, `<template #banner><Alert v-if="offline" /></template>`
   while `offline` is false, must not leave an empty banner box or an empty <h1>. */
function slotShows(name: 'banner' | 'title'): boolean {
  const slot: Slots[string] | undefined = slots[name];
  return slot !== undefined && slot().some(vnodeShows);
}

const root: Ref<HTMLElement | null> = ref(null);
/* aria-controls on every toggle needs an id to point at. */
const sidebarId: string = `fdy-app-sidebar-${useId()}`;
let stopWatching: (() => void) | null = null;
let stopResizer: (() => void) | null = null;
const bounds = (): FdyWidthBounds => ({ min: props.sidebarMin, max: props.sidebarMax });

/* A stored width, applied only while the handle exists: with it the kit owns --fdy-app-sidebar-w on
   the root. A clamp the app did not ask for is reported back, so the app's copy follows. */
function applyWidth(): void {
  const el: HTMLElement | null = root.value;
  if (el === null || !props.resizable) return;
  if (props.sidebarWidth === undefined) {
    writeSidebarWidth(el, null);
  } else {
    const width: number = clampWidth(props.sidebarWidth, bounds());
    writeSidebarWidth(el, width);
    if (width !== props.sidebarWidth) emit('update:sidebarWidth', width);
  }
  syncResizer(el, bounds());
}

function attachResizer(): void {
  const el: HTMLElement | null = root.value;
  if (el === null) return;
  if (stopResizer !== null) {
    stopResizer();
    stopResizer = null;
  }
  if (!props.resizable) return;
  stopResizer = bindResizer(el, {
    bounds,
    onChange: (width: number | null): void => emit('update:sidebarWidth', width === null ? undefined : width),
  });
  applyWidth();
}

watch((): boolean => props.resizable, (on: boolean): void => {
  attachResizer();
  /* Off: drop the width the kit wrote, so the stylesheet (or the app's own value) applies again. */
  if (!on && root.value !== null) writeSidebarWidth(root.value, null);
}, { flush: 'post' });
watch((): number | undefined => props.sidebarWidth, applyWidth, { flush: 'post' });
watch([(): number => props.sidebarMin, (): number => props.sidebarMax], (): void => {
  const el: HTMLElement | null = root.value;
  if (el !== null && props.resizable) syncResizer(el, bounds());
}, { flush: 'post' });
/* The viewport half of the answer, kept separate from `overlay` now that a prop can also decide it:
   a mode switch and a resize both change whether the nav floats, and only one of them is a viewport
   event. */
const wide: Ref<boolean> = ref(true);
const overlay: ComputedRef<boolean> = computed((): boolean => !wide.value || props.navMode === 'overlay');
const uncontrolled: Ref<boolean> = ref(true);
const restoreTo: Ref<Element | null> = ref(null);
let media: MediaQueryList | null = null;
/* Set while a viewport change is driving the state, so the watcher below reconciles `inert` and the
   classes but leaves FOCUS alone: a resize is not a reader asking to go somewhere. */
let fromResize: boolean = false;

const navVisible: ComputedRef<boolean> = computed((): boolean =>
  props.navOpen === undefined ? uncontrolled.value : props.navOpen,
);

const shellClass: ComputedRef<string> = computed((): string => {
  /* `--nav-overlay` rides on the MODE, not on the viewport: below the breakpoint the stylesheet's
     own media query already makes the nav off-canvas, so the class would be redundant there, and
     carrying it anyway is what lets one class answer "is this shell in overlay mode?" at any width. */
  const mode: string = props.navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  const bar: string = props.showTopbar ? '' : ' fdy-app--no-topbar';
  if (overlay.value) return `fdy-app${mode}${bar}${navVisible.value ? ' fdy-app--nav-open' : ''}`;
  return `fdy-app${mode}${bar}${navVisible.value ? '' : ' fdy-app--nav-collapsed'}`;
});

function setVisible(next: boolean): void {
  uncontrolled.value = next;
  emit('update:navOpen', next);
}

/* Focus is moved AFTER the class change has been rendered, or the panel is still off-canvas and
   the browser refuses to focus what it cannot lay out. */
watch([navVisible, overlay], ([visible, isOverlay]: [boolean, boolean]): void => {
  const el: HTMLElement | null = root.value;
  if (el === null) return;
  applyShellState(el, { navVisible: visible, overlay: isOverlay });
  if (fromResize) {
    fromResize = false;
    return;
  }
  if (!isOverlay) return;
  if (visible) restoreTo.value = focusPanel(el);
  else restoreFocus(el, restoreTo.value);
}, { flush: 'post' });

/* One listener on the root for every toggle, the topbar's and the app's, a toggle mounted later
   included (#146). */
function onRootClick(e: MouseEvent): void {
  const el: HTMLElement | null = root.value;
  if (el !== null && toggleFrom(el, e.target) !== null) setVisible(!navVisible.value);
}

function onBackdrop(): void {
  if (overlay.value && navVisible.value) setVisible(false);
}

/* Following a link in an overlay nav means "take me there", the panel must not stay over the page
   it was just asked for. On a wide viewport the nav is a column and clicking it changes nothing. */
function onSidebarClick(e: MouseEvent): void {
  if (!overlay.value || !navVisible.value) return;
  const target: HTMLElement | null = e.target as HTMLElement | null;
  if (target !== null && target.closest('.fdy-nav__item') !== null) setVisible(false);
}

function onKeydown(e: KeyboardEvent): void {
  const el: HTMLElement | null = root.value;
  if (el === null || !overlay.value || !navVisible.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    setVisible(false);
    return;
  }
  trapTab(el, e);
}

/* Both directions matter, and they are not symmetrical.
   Narrowing with the nav visible would drop an overlay panel over a page nobody asked to leave, so
   the nav is hidden. Widening is harmless, a visible nav simply becomes the column again, and the
   watcher clears the `inert` the overlay had put on the content. */
function onMediaChange(): void {
  const nowWide: boolean = media !== null && media.matches;
  if (nowWide === wide.value) return;
  const wasOverlay: boolean = overlay.value;
  const nextOverlay: boolean = !nowWide || props.navMode === 'overlay';
  /* Only when the watcher will actually fire. In overlay MODE, crossing the breakpoint changes
     neither `overlay` nor `navVisible`, so nothing re-runs — and a flag left standing here would
     silently swallow the focus move of the next real toggle. */
  if (nextOverlay !== wasOverlay) fromResize = true;
  wide.value = nowWide;
  if (nextOverlay && !wasOverlay && navVisible.value) setVisible(false);
}

/* Switching mode is not a reader asking to go somewhere either, so focus stays put. Turning overlay
   ON over a visible column would drop a panel across a page nobody asked to leave, so it closes;
   turning it OFF leaves visibility alone, because `navOpen` is the reader's answer and a mode change
   is not a reason to overrule it. */
watch((): 'push' | 'overlay' => props.navMode, (mode: 'push' | 'overlay'): void => {
  fromResize = true;
  if (mode === 'overlay' && wide.value && navVisible.value) setVisible(false);
});

onMounted((): void => {
  media = window.matchMedia(NAV_QUERY);
  wide.value = media.matches;
  /* An overlay nav starts CLOSED even on a wide screen: it covers the page, so opening it unasked
     is the same intrusion it would be on a phone. A pushing column starts open. */
  uncontrolled.value = media.matches && props.navMode !== 'overlay';
  media.addEventListener('change', onMediaChange);
  document.addEventListener('keydown', onKeydown);
  const el: HTMLElement | null = root.value;
  if (el !== null) {
    applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value });
    stopWatching = watchParts(el, (): void => applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value }));
    attachResizer();
  }
});

onBeforeUnmount((): void => {
  if (media !== null) media.removeEventListener('change', onMediaChange);
  document.removeEventListener('keydown', onKeydown);
  if (stopWatching !== null) stopWatching();
  if (stopResizer !== null) stopResizer();
});
</script>

<template>
  <div ref="root" :class="shellClass" @click="onRootClick">
    <slot name="skip" />

    <aside :id="sidebarId" class="fdy-app__sidebar" @click="onSidebarClick">
      <slot name="brand" />
      <slot name="nav" />
    </aside>

    <!-- `hidden` is static: the shell state owns it (adapters/core/app-shell.js). -->
    <div
      v-if="resizable"
      class="fdy-app__resizer"
      role="separator"
      aria-orientation="vertical"
      tabindex="0"
      :aria-label="resizeLabel"
      hidden
    />

    <div class="fdy-app__content">
      <header v-if="showTopbar" class="fdy-app__topbar">
        <button
          class="fdy-app__navtoggle"
          type="button"
          :aria-label="toggleLabel"
        ><slot name="toggle-icon">&#9776;</slot></button>

        <h1 v-if="title !== '' || slotShows('title')" class="fdy-app__title">
          <slot name="title">{{ title }}</slot>
        </h1>

        <slot name="topbar" />
      </header>

      <div v-if="slotShows('banner')" class="fdy-app__banner"><slot name="banner" /></div>

      <main :class="mainFlush ? 'fdy-app__main fdy-app__main--flush' : 'fdy-app__main'" id="main" tabindex="-1">
        <slot />
      </main>
    </div>

    <div class="fdy-app__backdrop" @click="onBackdrop" />
  </div>
</template>
