import { breakpoints } from '@cahyo-dimas/freeday/breakpoints';

/** Up to the width where the shell swaps sidebar for drawer: the bottom nav, the action bar, touch density. */
export const PHONE: string = `(max-width: ${breakpoints.nav - 0.02}px)`;
/** Wide enough for the journal detail beside the register instead of in a drawer. */
export const WIDE: string = `(min-width: ${breakpoints.lg}px)`;

/** Compact on a desk, touch (44px targets) on a phone: set once at start, then kept in step with the viewport. */
export function followDensity(): void {
  const phone: MediaQueryList = window.matchMedia(PHONE);
  const apply = (): void => {
    document.documentElement.setAttribute('data-density', phone.matches ? 'touch' : 'compact');
  };
  apply();
  phone.addEventListener('change', apply);
}
