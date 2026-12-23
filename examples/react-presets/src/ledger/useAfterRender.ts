import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** What Vue's nextTick does for these screens. The function returned queues `fn` to run once React has
 *  committed the calling component's next render, after its children's effects: an element that render
 *  adds is in the DOM, and a dialog it opens or closes has done so. Queueing forces that render. */
export function useAfterRender(): (fn: () => void) => void {
  const queue: RefObject<Array<() => void>> = useRef<Array<() => void>>([]);
  const [, setTick] = useState<number>(0);
  useEffect((): void => {
    if (queue.current.length === 0) return;
    const run: Array<() => void> = queue.current;
    queue.current = [];
    run.forEach((fn: () => void): void => fn());
  });
  return useCallback((fn: () => void): void => {
    queue.current = [...queue.current, fn];
    setTick((t: number): number => t + 1);
  }, []);
}
