<script setup lang="ts">
/* The open journal (spec §6): number and status, audit, lines with their totals, the reversal link and the
 * actions of spec §7.3. The same markup serves the pane beside the register and the drawer. */
import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import type { Account, Journal, Line } from './data';
import { BADGE, STATUS_LABEL, formatAmount, formatDate, formatDateTime } from './ledger';
import { ACTION_LABEL, actionsOf } from './actions';
import type { DetailAction } from './actions';

interface Fact { term: string; value: string }
interface LineView { key: string; title: string; side: string; note: string; amount: string }

const props = defineProps<{
  journal: Journal | null;
  accounts: readonly Account[];
  /** The action whose change is running: its button shows the spinner, and every action waits. */
  pending: DetailAction | null;
  /** The register is reloading (or its load failed): the journal shown is the previous answer's, so no
   *  action can run on it until the new one arrives. */
  waiting: boolean;
}>();
const emit = defineEmits<{ action: [name: DetailAction] }>();

const ACTION_CLASS: Readonly<Partial<Record<DetailAction, string>>> = {
  post: 'fdy-btn fdy-btn--sm', delete: 'fdy-btn fdy-btn--ghost fdy-btn--danger fdy-btn--sm',
};

function accountName(code: string): string {
  const a: Account | undefined = props.accounts.find((x: Account): boolean => x.code === code);
  if (a === undefined) throw new Error(`LedgerDetail: unknown account "${code}"`);
  return `${a.code} ${a.name}`;
}
function sideTotal(lines: readonly Line[], side: 'debit' | 'credit'): number {
  return lines.reduce((s: number, l: Line): number => s + l[side], 0);
}

const facts: ComputedRef<Fact[]> = computed((): Fact[] => {
  const j: Journal | null = props.journal;
  if (j === null) return [];
  const base: Fact[] = [{ term: 'Tanggal', value: formatDate(j.date) }, { term: 'Dibuat oleh', value: `${j.createdBy}, ${formatDateTime(j.createdAt)}` }];
  return j.postedAt === null ? base : [...base, { term: 'Diposting', value: formatDateTime(j.postedAt) }];
});
/* One line: the account as the title, its side and note below, the amount pinned right, so the drawer's
   narrow width leaves the account name whole. */
const lines: ComputedRef<LineView[]> = computed((): LineView[] => (props.journal === null ? [] : props.journal.lines.map(
  (l: Line, i: number): LineView => ({ key: `${i}-${l.account}`, title: accountName(l.account), side: l.debit > 0 ? 'Debit' : 'Kredit',
    note: l.note, amount: formatAmount(l.debit > 0 ? l.debit : l.credit) }),
)));
const link: ComputedRef<string | null> = computed((): string | null => {
  const j: Journal | null = props.journal;
  if (j === null) return null;
  if (j.reversedBy !== null) return `Dibalik oleh ${j.reversedBy}`;
  return j.reversalOf !== null ? `Membalik ${j.reversalOf}` : null;
});
const actions: ComputedRef<DetailAction[]> = computed((): DetailAction[] => (props.journal === null ? [] : actionsOf(props.journal)));
</script>

<template>
  <section id="detail">
    <div v-if="journal === null" class="fdy-state fdy-state--compact" id="detail-empty"><span class="fdy-state__text">Pilih transaksi untuk melihat jurnalnya</span></div>
    <div v-else class="fdy-page-section" id="detail-body">
      <div>
        <h3 class="fdy-title-card" id="detail-title" tabindex="-1">{{ journal.number }}</h3>
        <span id="detail-status" :class="BADGE[journal.status]">{{ STATUS_LABEL[journal.status] }}</span>
      </div>
      <p id="detail-desc">{{ journal.description }}</p>
      <dl class="fdy-dl fdy-dl--rows" id="detail-audit">
        <template v-for="f in facts" :key="f.term"><dt>{{ f.term }}</dt><dd>{{ f.value }}</dd></template>
      </dl>
      <ul class="fdy-list" id="detail-lines">
        <li v-for="l in lines" :key="l.key">
          <div class="fdy-list__row">
            <span class="fdy-list__main">
              <span class="fdy-list__title">{{ l.title }}</span>
              <span class="fdy-list__meta"><span>{{ l.side }}</span><span v-if="l.note !== ''">{{ l.note }}</span></span>
            </span>
            <span class="fdy-list__aside fdy-mono">{{ l.amount }}</span>
          </div>
        </li>
      </ul>
      <dl class="fdy-dl fdy-dl--rows">
        <dt>Total debit</dt><dd class="fdy-mono" id="detail-debit">{{ formatAmount(sideTotal(journal.lines, 'debit')) }}</dd>
        <dt>Total kredit</dt><dd class="fdy-mono" id="detail-credit">{{ formatAmount(sideTotal(journal.lines, 'credit')) }}</dd>
      </dl>
      <p v-if="link !== null" id="detail-link">{{ link }}</p>
      <p v-if="journal.reason !== null" id="detail-reason">Alasan: {{ journal.reason }}</p>
      <div class="fdy-page__actions" id="detail-actions">
        <button v-for="key in actions" :key="key" :class="ACTION_CLASS[key] ?? 'fdy-btn fdy-btn--ghost fdy-btn--sm'" type="button"
                :data-action="key" :disabled="pending !== null || waiting" @click="emit('action', key)">
          {{ ACTION_LABEL[key] }}<span v-if="pending === key" class="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span>
        </button>
      </div>
    </div>
  </section>
</template>
