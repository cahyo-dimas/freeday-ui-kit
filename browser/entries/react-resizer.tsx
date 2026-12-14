// A React app on FdyResizer (#150); mirrors vue-resizer.js (same ids, same window.rz probe) so one suite
// asserts both stacks.
import { Component, useState, type JSX, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyResizer, type FdyResizerEdge } from '../../adapters/react/index.js';

type BadCase = 'none' | 'controls' | 'edge' | 'property';
interface ResizerProbe {
  reported: (number | 'undefined')[]; errors: string[]; clicks: number; setShown: (v: boolean) => void;
  setSize: (v: number | undefined) => void; setMax: (v: number) => void; setBad: (v: BadCase) => void;
}
declare global { interface Window { rz: ResizerProbe } }
window.rz = { reported: [], errors: [], clicks: 0, setShown: (): void => {}, setSize: (): void => {}, setMax: (): void => {}, setBad: (): void => {} };

/* Props a typed app cannot write; the cast stands for a JS caller or props from a server. */
const BAD: Record<BadCase, { controls: string; edge: FdyResizerEdge; property: string }> = {
  none: { controls: 'rz-bad-pane', edge: 'top', property: '--bad-h' },
  controls: { controls: '', edge: 'top', property: '--bad-h' },
  edge: { controls: 'rz-bad-pane', edge: 'middle' as unknown as FdyResizerEdge, property: '--bad-h' },
  property: { controls: 'rz-bad-pane', edge: 'top', property: 'bad-h' },
};

/* Records what a render throws, so a rule test can read it instead of losing the whole app. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(err: Error): void { window.rz.errors.push(err.message); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

function App(): JSX.Element {
  const [size, setSize] = useState<number | undefined>(undefined);
  const [max, setMax] = useState<number>(400);
  const [bad, setBad] = useState<BadCase>('none');
  const [shown, setShown] = useState<boolean>(true);
  window.rz.setShown = setShown;
  window.rz.setSize = setSize;
  window.rz.setMax = setMax;
  window.rz.setBad = setBad;
  return (
    <div>
      <button id="rz-probe" type="button" onClick={(): void => { window.rz.clicks += 1; }}>Probe</button>
      {shown ? <div id="rz-split" className="split">
        <div className="pane-main">Chat</div>
        <FdyResizer id="rz" controls="rz-pane" edge="left" property="--rz-w" min={200} max={max} size={size} accent={true}
                    data-fdy-text-resize-placed="Width {px}."
                    onSizeChange={(v: number | undefined): void => { window.rz.reported.push(v === undefined ? 'undefined' : v); setSize(v); }} />
        <aside id="rz-pane">Pane</aside>
      </div> : null}
      <div id="rz-bad-split" className="split split--col">
        <Catch><FdyResizer id="rz-bad" {...BAD[bad]} /></Catch>
        <section id="rz-bad-pane">Bad pane</section>
      </div>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
