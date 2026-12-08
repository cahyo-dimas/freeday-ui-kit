import type { ReactNode } from 'react';

/**
 * Whether an optional region holds something. React renders nothing for `null`, `undefined`, `false`,
 * `''` and an array of those, but an empty heading, banner box or menu header would still be in the
 * page, and an aria-describedby would point at it.
 */
export function hasContent(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(hasContent);
  return node !== undefined && node !== null && node !== false && node !== '';
}
