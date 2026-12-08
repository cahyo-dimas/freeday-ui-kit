import { Comment, Fragment, Text, type Slot, type VNode } from 'vue';

/* A vnode that shows something: not a comment (what `v-if="false"` compiles to), not whitespace, and
   a fragment counts through its children. */
function vnodeShows(vnode: VNode): boolean {
  if (vnode.type === Comment) return false;
  if (vnode.type === Text) return typeof vnode.children === 'string' && vnode.children.trim() !== '';
  if (vnode.type === Fragment) return Array.isArray(vnode.children) && (vnode.children as VNode[]).some(vnodeShows);
  return true;
}

/**
 * Whether a slot is present and renders something. A slot that is present but renders nothing,
 * `<template #banner><Alert v-if="offline" /></template>` while `offline` is false, must not leave an
 * empty box, an empty heading or an aria-describedby that points at nothing. Call it during render,
 * as the slot itself is called.
 */
export function slotShows(slot: Slot | undefined): boolean {
  return slot !== undefined && slot().some(vnodeShows);
}
