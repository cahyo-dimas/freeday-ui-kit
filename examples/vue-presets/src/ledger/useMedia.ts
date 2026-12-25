import { onBeforeUnmount, ref } from 'vue';
import type { Ref } from 'vue';

/** Whether a media query matches, kept current until the component unmounts. */
export function useMedia(query: string): Ref<boolean> {
  const list: MediaQueryList = window.matchMedia(query);
  const matches: Ref<boolean> = ref(list.matches);
  const update = (): void => { matches.value = list.matches; };
  list.addEventListener('change', update);
  onBeforeUnmount((): void => { list.removeEventListener('change', update); });
  return matches;
}
