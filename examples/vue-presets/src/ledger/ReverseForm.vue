<script setup lang="ts">
/* The reversal form (spec §7.7). Freeday.confirm has no input field, so this is a modal of its own: the
 * reversal date and a required reason. While the reversal saves, the form cannot be closed. */
import { computed, nextTick, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { FdyDatepicker, FdyModal } from '@cahyo-dimas/freeday/vue';
import { TODAY, reverseJournal } from './data';
import type { Journal, ReversalResult } from './data';
import { DATEPICKER_TEXT } from './calendar';
import { fail, succeed } from './feedback';

const props = defineProps<{
  open: boolean;
  /** The posted journal to reverse; null while the form is closed. */
  source: Journal | null;
}>();
const emit = defineEmits<{ reversed: [result: ReversalResult]; close: [] }>();

const date: Ref<string> = ref(TODAY);
const reason: Ref<string> = ref('');
const attempted: Ref<boolean> = ref(false);
const saving: Ref<boolean> = ref(false);
const reasonEl: Ref<HTMLTextAreaElement | null> = ref(null);

const title: ComputedRef<string> = computed((): string => (props.source === null ? 'Balik jurnal' : `Balik ${props.source.number}`));
const missing: ComputedRef<boolean> = computed((): boolean => attempted.value && reason.value.trim() === '');

watch((): boolean => props.open, (open: boolean): void => {
  if (!open) return;
  date.value = TODAY;
  reason.value = '';
  attempted.value = false;
  saving.value = false;
  void nextTick((): void => reasonEl.value?.focus());
}, { immediate: true });

function close(): void {
  if (!saving.value) emit('close');
}
/** An empty reason is refused (aria-invalid and its message, focus on the field); otherwise reverse. */
async function save(): Promise<void> {
  const j: Journal | null = props.source;
  if (j === null) throw new Error('ReverseForm: save with no journal to reverse');
  attempted.value = true;
  if (reason.value.trim() === '') {
    reasonEl.value?.focus();
    return;
  }
  saving.value = true;
  try {
    const result: ReversalResult = await reverseJournal(j.number, date.value, reason.value);
    succeed(`${j.number} dibalik dengan ${result.reversal.number}`);
    emit('reversed', result);
  } catch (err: unknown) {
    fail(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <FdyModal id="reverse-modal" :open="open" size="sm" :title="title" close-label="Tutup" @close="close">
    <form class="fdy-page-section" id="reverse-form" novalidate @submit.prevent>
      <div class="fdy-field fdy-field--full">
        <span class="fdy-label" id="rv-date-label">Tanggal pembalikan</span>
        <FdyDatepicker v-model="date" min="2026-12-01" max="2027-01-31" aria-labelledby="rv-date-label" v-bind="DATEPICKER_TEXT" />
      </div>
      <div class="fdy-field fdy-field--full">
        <label class="fdy-label" for="rv-reason">Alasan</label>
        <textarea ref="reasonEl" class="fdy-textarea" id="rv-reason" rows="3" required :value="reason"
                  :aria-invalid="missing ? 'true' : undefined" :aria-describedby="missing ? 'rv-reason-msg' : undefined"
                  @input="reason = ($event.target as HTMLTextAreaElement).value"></textarea>
        <p v-if="missing" class="fdy-help fdy-help--error" id="rv-reason-msg">Alasan wajib diisi</p>
      </div>
    </form>
    <template #footer>
      <button class="fdy-btn fdy-btn--ghost" type="button" :disabled="saving" @click="close">Batal</button>
      <button class="fdy-btn" type="button" id="rv-save" :disabled="saving" @click="save">
        Balik jurnal<span v-if="saving" class="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span>
      </button>
    </template>
  </FdyModal>
</template>
