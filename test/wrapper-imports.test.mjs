// Every relative module a typed wrapper imports must carry types. Vue SFCs ship as source, so an app's
// vue-tsc checks them under the app's own tsconfig: a `.js` sibling without a `.d.ts` is TS7016
// ("implicitly has an 'any' type") in any strict app, and its build fails (3.30.0: FdyKanban.vue →
// ../useFreeday.js). The kit's own typecheck covers React only, so this scan is the guard for both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['adapters/vue', 'adapters/vue/components', 'adapters/react', 'adapters/react/components'];
const SOURCE = /\.(vue|ts|tsx)$/;

/** Relative specifiers imported (or re-exported) by one source file. */
function relativeImports(text) {
  return [...text.matchAll(/\bfrom\s+'(\.{1,2}\/[^']+)'/g)].map((m) => m[1]);
}

/** Whether TypeScript finds declarations for `spec` imported from `dir`. */
function typed(dir, spec) {
  const base = join(dir, spec);
  if (spec.endsWith('.vue')) return existsSync(base);
  const stem = base.replace(/\.js$/, '');
  return ['.d.ts', '.ts', '.tsx'].some((ext) => existsSync(stem + ext) || existsSync(base + ext));
}

function untyped() {
  const found = [];
  for (const rel of DIRS) {
    const dir = join(ROOT, rel);
    for (const name of readdirSync(dir).filter((n) => SOURCE.test(n) && !n.endsWith('.d.ts'))) {
      for (const spec of relativeImports(readFileSync(join(dir, name), 'utf8'))) {
        if (!typed(dir, spec)) found.push(`${rel}/${name} -> ${spec}`);
      }
    }
  }
  return found;
}

test('every relative import of a Vue or React wrapper source has types', () => {
  assert.deepEqual(untyped(), []);
});

test('the scan sees the wrappers it guards (a scan that reads nothing passes vacuously)', () => {
  const kanban = readFileSync(join(ROOT, 'adapters/vue/components/FdyKanban.vue'), 'utf8');
  assert.ok(relativeImports(kanban).includes('../useFreeday.js'), 'FdyKanban.vue imports ../useFreeday.js');
  assert.ok(relativeImports(readFileSync(join(ROOT, 'adapters/vue/components/FdyDatepicker.vue'), 'utf8')).includes('../../core/date-range.js'));
  assert.equal(typed(join(ROOT, 'adapters/vue/components'), '../nope.js'), false, 'a missing module is reported');
});
