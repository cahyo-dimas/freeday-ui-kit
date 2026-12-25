import { useSyncExternalStore } from 'react';

/** Whether a media query matches, re-rendering when it changes. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange: () => void): (() => void) => {
      const list: MediaQueryList = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return (): void => { list.removeEventListener('change', onChange); };
    },
    (): boolean => window.matchMedia(query).matches,
  );
}
