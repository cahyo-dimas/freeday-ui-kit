<script setup lang="ts">
/* One icon of icons.ts as inline SVG, aria-hidden: the text beside it always names what it shows. */
import { ICONS } from './icons';
import type { IconName } from './icons';

const props = defineProps<{ name: IconName }>();
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <component :is="el[0]" v-for="(el, i) in ICONS[props.name]" :key="i" v-bind="el[1]" />
  </svg>
</template>
