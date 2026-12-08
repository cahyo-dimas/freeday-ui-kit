/* Browser regression spec, the popover panel (#129, spec docs/superpowers/specs/2026-12-04-popover-panel-design.md).
 * Run via `npm run test:browser`. A non-modal dialog opened from a button that stays open while the
 * user changes several choices; every row of the spec's behaviour table, with real keyboard and
 * pointer input. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-popover.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const shown = (p, id) => p.evalJS(`!document.getElementById('${id}').hidden`);
const ready = (p) => p.waitFor('document.querySelector("#pop[data-fdy-popover-ready]")');
const events = (p) => json(p, 'window.events.splice(0)');

test('click opens, wires ARIA, moves focus to the first control, and a choice keeps it open', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-controls')`), 'panel');
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-expanded')`), 'true');
    assert.equal(await active(p), 'en', 'focus moves to the first control');
    await p.clickCenter('#id');
    assert.equal(await shown(p, 'panel'), true, 'changing a choice does not close the panel');
    assert.deepEqual(await events(p), ['pop:open:trigger']);
  });
});

test('a panel without an id gets one, and a panel without controls takes focus itself', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    const id = await p.evalJS(`document.querySelector('#pop2 .fdy-popover').id`);
    assert.match(id, /^fdy-popover-\d+$/);
    assert.equal(await p.evalJS(`document.getElementById('trig2').getAttribute('aria-controls')`), id);
    await p.clickCenter('#trig2');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#pop2 .fdy-popover')`), true);
    assert.equal(await p.evalJS(`document.querySelector('#pop2 .fdy-popover').getAttribute('tabindex')`), '-1');
  });
});

test('Escape closes and returns focus to the trigger; the trigger toggles it closed too', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
    await p.clickCenter('#trig');
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), false, 'a second click on the trigger closes it once, it does not reopen');
    assert.deepEqual(await events(p), ['pop:open:trigger', 'pop:close:escape', 'pop:open:trigger', 'pop:close:trigger']);
  });
});

test('data-fdy-popover-close closes and returns focus to the trigger', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#done');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:close-button']);
  });
});

test('a press outside closes it and leaves focus where it went', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#after');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'after');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:outside']);
  });
});

test('Tab past the last control closes it; moving between trigger and panel does not', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.pressKey('Tab', { shift: true });
    assert.equal(await active(p), 'trig', 'Shift+Tab from the first control lands on the trigger');
    assert.equal(await shown(p, 'panel'), true, 'the trigger is part of the popover');
    await p.pressKey('Tab'); await p.pressKey('Tab'); await p.pressKey('Tab'); await p.pressKey('Tab'); await p.pressKey('Tab');
    assert.equal(await shown(p, 'panel'), false, 'focus left the root');
    assert.equal(await active(p), 'trig2', 'focus continues to the next element; nothing is trapped');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:tab']);
  });
});

test('opening another popover closes this one', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#trig2');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await p.evalJS(`!document.querySelector('#pop2 .fdy-popover').hidden`), true);
    const pointer = await events(p);
    assert.ok(pointer.includes('pop:close:outside'), 'a press on another trigger is a press outside');
    assert.ok(pointer.includes('pop2:open:trigger'));
    assert.ok(!pointer.includes('pop:close:other-opened'));
    await p.evalJS(`FreedayPopover.open(document.getElementById('pop'))`);
    assert.equal(await p.evalJS(`document.querySelector('#pop2 .fdy-popover').hidden`), true);
    assert.ok((await events(p)).includes('pop2:close:other-opened'));
  });
});

test('a cancelled fdy-popover-close leaves the panel open', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.evalJS('window.veto = true');
    await p.pressKey('Escape');
    await p.clickCenter('#outside');
    assert.equal(await shown(p, 'panel'), true);
  });
});

test('a disabled trigger does nothing', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig3');
    assert.equal(await p.evalJS(`document.querySelector('#pop3 .fdy-popover').hidden`), true);
    assert.deepEqual((await events(p)).filter((e) => e.startsWith('pop3:')), [], 'no request was made');
  });
});

test('FreedayPopover.open/close apply the state, move focus, and dispatch nothing', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`FreedayPopover.open(document.getElementById('pop'))`);
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await active(p), 'en');
    await p.evalJS(`FreedayPopover.close(document.getElementById('pop'))`);
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig', 'focus was inside, so it returns to the trigger');
    assert.deepEqual(await events(p), []);
  });
});

test('Escape handled by a control inside is left alone, and Escape on a popover in a modal keeps the modal', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#cb .fdy-combo__button');
    await p.waitFor(`document.querySelector('#cb .fdy-combo__button').getAttribute('aria-expanded') === 'true'`);
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#cb .fdy-combo__button').getAttribute('aria-expanded') === 'false'`);
    assert.equal(await shown(p, 'panel'), true, 'the combo consumed Escape; the popover stays');
    assert.deepEqual(await events(p), ['pop:open:trigger']);
    await p.evalJS(`document.getElementById('modal').showModal()`);
    await p.clickCenter('#trig4');
    assert.equal(await p.evalJS(`!document.querySelector('#pop4 .fdy-popover').hidden`), true);
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.querySelector('#pop4 .fdy-popover').hidden`), true, 'the popover closed');
    assert.equal(await p.evalJS(`document.getElementById('modal').open`), true, 'the modal stayed open');
  });
});

test('the end alignment is read when the panel opens, not when it was bound', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('panel6').classList.add('fdy-popover--end')`);
    await p.clickCenter('#trig6');
    const g = await json(p, `(() => ({ panel: document.getElementById('panel6').getBoundingClientRect().right,
      trigger: document.getElementById('trig6').getBoundingClientRect().right }))()`);
    assert.ok(Math.abs(g.panel - g.trigger) <= 1, 'right edges line up, got ' + JSON.stringify(g));
  });
});

test('when the first focusable match cannot take focus, the panel does', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig7');
    assert.equal(await shown(p, 'panel7'), true);
    assert.equal(await active(p), 'panel7');
  });
});

test('without the Popover API it still opens, closes and returns focus through [hidden]', { skip }, async () => {
  await withPage(fixture, async (p) => {
    /* Reload with showPopover removed before the kit runs. */
    await p.cmd('Page.enable');
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'delete HTMLElement.prototype.showPopover; delete HTMLElement.prototype.hidePopover;' });
    /* Mark the old document: until the reload replaces it, it is already complete and ready, and a
       wait that passes on it lets the next eval land on the new page before the kit has run. */
    await p.evalJS('window.stale = true; setTimeout(() => location.reload(), 0); true');
    await p.waitFor('!window.stale && document.readyState === "complete" && document.querySelector("#pop[data-fdy-popover-ready]")');
    assert.equal(await p.evalJS('FreedayPopover.supported'), false);
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await active(p), 'en');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
  });
});

test('an outside press the page does not focus leaves focus off the trigger', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#nofocus');
    assert.equal(await shown(p, 'panel'), false);
    assert.notEqual(await active(p), 'trig', 'an outside press does not move focus');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:outside']);
  });
});

test('the panel has no UA popover padding or clipping', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('panel')).paddingTop`), '0px');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('panel')).overflowX`), 'visible');
  });
});

test('a root removed from the DOM while open does not break later presses or other popovers', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.evalJS(`window.det = document.getElementById('panel'); window.detTrig = document.getElementById('trig')`);
    await p.evalJS(`document.getElementById('pop').remove()`);
    await p.clickAt(10, 10);
    assert.equal(await p.evalJS('window.det.hidden'), true);
    assert.equal(await p.evalJS(`window.detTrig.getAttribute('aria-expanded')`), 'false');
    await p.evalJS(`FreedayPopover.open(document.getElementById('pop2'))`);
    assert.equal(await p.evalJS(`!document.querySelector('#pop2 .fdy-popover').hidden`), true);
  });
});

test('data-fdy-ignore stops auto-hydration only; an explicit open still works', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`document.getElementById('pop5').hasAttribute('data-fdy-popover-ready')`), false);
    await p.evalJS(`FreedayPopover.open(document.getElementById('pop5'))`);
    assert.equal(await p.evalJS(`!document.querySelector('#pop5 .fdy-popover').hidden`), true);
    await assert.rejects(p.evalJS(`FreedayPopover.open(document.getElementById('before'))`), /needs one/);
  });
});

test('Enter on the focused trigger opens it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('trig').focus()`);
    await p.pressEnter();
    assert.equal(await shown(p, 'panel'), true);
  });
});

test('Escape with focus on the trigger closes it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.pressKey('Tab', { shift: true });
    assert.equal(await active(p), 'trig');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
  });
});

test('a cancelled fdy-popover-open keeps it closed', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS('window.vetoOpen = true');
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-expanded')`), 'false');
  });
});

test('init on a root added after load stamps the ready flag, so the unhydrated check stays quiet', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`window.warns = []; const w = console.warn; console.warn = (...a) => { window.warns.push(String(a[0])); w.apply(console, a); };
      const r = document.createElement('div'); r.setAttribute('data-fdy-popover', ''); r.id = 'late';
      r.innerHTML = '<button class="fdy-btn" type="button" id="trigL" aria-haspopup="dialog">Late</button><div class="fdy-popover" role="dialog" aria-label="Late" hidden><button type="button">z</button></div>';
      document.querySelector('.row').appendChild(r);
      FreedayPopover.init(r);`);
    assert.equal(await p.evalJS(`document.getElementById('late').dataset.fdyPopoverReady`), '1');
    await p.clickCenter('#trigL');
    assert.equal(await p.evalJS(`!document.querySelector('#late .fdy-popover').hidden`), true);
    assert.equal(await p.evalJS(`window.warns.filter((m) => m.includes('data-fdy-popover')).length`), 0);
  });
});
