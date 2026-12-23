import type { ReactElement } from 'react';
import { FdyAppShell } from '@cahyo-dimas/freeday/react';
import { PHONE } from './layout';
import { useMedia } from './useMedia';

export function Ledger(): ReactElement {
  const phone: boolean = useMedia(PHONE);
  return (
    <FdyAppShell title="Buku besar" toggleLabel="Navigasi" brand={<span className="fdy-app__brand"><span className="fdy-app__brand-text"><span className="fdy-app__brand-title">Pembukuan</span></span></span>}>
      {!phone ? <button id="new-journal" className="fdy-btn" type="button">Jurnal baru</button> : null}
      {phone ? (
        <div className="fdy-actionbar">
          <button id="new-journal-mobile" className="fdy-btn" type="button">Jurnal baru</button>
        </div>
      ) : null}
    </FdyAppShell>
  );
}
