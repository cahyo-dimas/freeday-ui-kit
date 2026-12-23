/* The open journal (spec §6): number and status, audit, lines with their totals, the reversal link and the
 * actions of spec §7.3. The same markup serves the pane beside the register and the drawer. */
import { Fragment } from 'react';
import type { ReactElement } from 'react';
import type { Account, Journal, Line } from './data';
import { BADGE, STATUS_LABEL, formatAmount, formatDate, formatDateTime } from './ledger';
import { ACTION_LABEL, actionsOf } from './actions';
import type { DetailAction } from './actions';

interface Fact { term: string; value: string }
interface LineView { key: string; title: string; side: string; note: string; amount: string }

export interface LedgerDetailProps {
  journal: Journal | null;
  accounts: readonly Account[];
  /** The action whose change is running: its button shows the spinner, and every action waits. */
  pending: DetailAction | null;
  /** The register is reloading (or its load failed): the journal shown is the previous answer's, so no
   *  action can run on it until the new one arrives. */
  waiting: boolean;
  onAction: (name: DetailAction) => void;
}

const ACTION_CLASS: Readonly<Partial<Record<DetailAction, string>>> = {
  post: 'fdy-btn fdy-btn--sm', delete: 'fdy-btn fdy-btn--ghost fdy-btn--danger fdy-btn--sm',
};

function accountName(accounts: readonly Account[], code: string): string {
  const a: Account | undefined = accounts.find((x: Account): boolean => x.code === code);
  if (a === undefined) throw new Error(`LedgerDetail: unknown account "${code}"`);
  return `${a.code} ${a.name}`;
}
function sideTotal(lines: readonly Line[], side: 'debit' | 'credit'): number {
  return lines.reduce((s: number, l: Line): number => s + l[side], 0);
}
function factsOf(j: Journal): Fact[] {
  const base: Fact[] = [{ term: 'Tanggal', value: formatDate(j.date) }, { term: 'Dibuat oleh', value: `${j.createdBy}, ${formatDateTime(j.createdAt)}` }];
  return j.postedAt === null ? base : [...base, { term: 'Diposting', value: formatDateTime(j.postedAt) }];
}
/* One line: the account as the title, its side and note below, the amount pinned right, so the drawer's
   narrow width leaves the account name whole. */
function linesOf(accounts: readonly Account[], j: Journal): LineView[] {
  return j.lines.map((l: Line, i: number): LineView => ({ key: `${i}-${l.account}`, title: accountName(accounts, l.account),
    side: l.debit > 0 ? 'Debit' : 'Kredit', note: l.note, amount: formatAmount(l.debit > 0 ? l.debit : l.credit) }));
}
function linkOf(j: Journal): string | null {
  if (j.reversedBy !== null) return `Dibalik oleh ${j.reversedBy}`;
  return j.reversalOf !== null ? `Membalik ${j.reversalOf}` : null;
}

export function LedgerDetail(props: LedgerDetailProps): ReactElement {
  const j: Journal | null = props.journal;
  if (j === null) {
    return (
      <section id="detail">
        <div className="fdy-state fdy-state--compact" id="detail-empty"><span className="fdy-state__text">Pilih transaksi untuk melihat jurnalnya</span></div>
      </section>
    );
  }
  const link: string | null = linkOf(j);
  return (
    <section id="detail">
      <div className="fdy-page-section" id="detail-body">
        <div>
          <h3 className="fdy-title-card" id="detail-title" tabIndex={-1}>{j.number}</h3>
          <span id="detail-status" className={BADGE[j.status]}>{STATUS_LABEL[j.status]}</span>
        </div>
        <p id="detail-desc">{j.description}</p>
        <dl className="fdy-dl fdy-dl--rows" id="detail-audit">
          {factsOf(j).map((f: Fact): ReactElement => <Fragment key={f.term}><dt>{f.term}</dt><dd>{f.value}</dd></Fragment>)}
        </dl>
        <ul className="fdy-list" id="detail-lines">
          {linesOf(props.accounts, j).map((l: LineView): ReactElement => (
            <li key={l.key}>
              <div className="fdy-list__row">
                <span className="fdy-list__main">
                  <span className="fdy-list__title">{l.title}</span>
                  <span className="fdy-list__meta"><span>{l.side}</span>{l.note !== '' ? <span>{l.note}</span> : null}</span>
                </span>
                <span className="fdy-list__aside fdy-mono">{l.amount}</span>
              </div>
            </li>
          ))}
        </ul>
        <dl className="fdy-dl fdy-dl--rows">
          <dt>Total debit</dt><dd className="fdy-mono" id="detail-debit">{formatAmount(sideTotal(j.lines, 'debit'))}</dd>
          <dt>Total kredit</dt><dd className="fdy-mono" id="detail-credit">{formatAmount(sideTotal(j.lines, 'credit'))}</dd>
        </dl>
        {link !== null ? <p id="detail-link">{link}</p> : null}
        {j.reason !== null ? <p id="detail-reason">Alasan: {j.reason}</p> : null}
        <div className="fdy-page__actions" id="detail-actions">
          {actionsOf(j).map((key: DetailAction): ReactElement => (
            <button key={key} className={ACTION_CLASS[key] ?? 'fdy-btn fdy-btn--ghost fdy-btn--sm'} type="button" data-action={key}
                    disabled={props.pending !== null || props.waiting} onClick={(): void => props.onAction(key)}>
              {ACTION_LABEL[key]}{props.pending === key ? <span className="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span> : null}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
