/* One icon of icons.ts as inline SVG, aria-hidden: the text beside it always names what it shows. */
import { createElement } from 'react';
import type { ReactElement } from 'react';
import { ICONS } from './icons';
import type { IconElement, IconName } from './icons';

interface LedgerIconProps { name: IconName }

export function LedgerIcon({ name }: LedgerIconProps): ReactElement {
  const elements: readonly IconElement[] = ICONS[name];
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {elements.map((el: IconElement, i: number): ReactElement => createElement(el[0], { key: i, ...el[1] }))}
    </svg>
  );
}
