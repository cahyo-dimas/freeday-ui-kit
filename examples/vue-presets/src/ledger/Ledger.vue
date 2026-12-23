<script setup lang="ts">
import { FdyAppShell } from '@cahyo-dimas/freeday/vue';
import { PHONE } from './layout';
import { useMedia } from './useMedia';
import type { Ref } from 'vue';

const phone: Ref<boolean> = useMedia(PHONE);
</script>

<template>
  <FdyAppShell title="Buku besar" toggle-label="Navigasi">
    <template #brand><span class="fdy-app__brand"><span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Pembukuan</span></span></span></template>
    <button v-if="!phone" id="new-journal" class="fdy-btn" type="button">Jurnal baru</button>
    <div v-if="phone" class="fdy-actionbar">
      <button id="new-journal-mobile" class="fdy-btn" type="button">Jurnal baru</button>
    </div>
  </FdyAppShell>
</template>
