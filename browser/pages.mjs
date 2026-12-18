/* Browser regression spec: every page the site publishes loads with no error at all, draws its content, and stays
 * clean through the docs' own controls (language, theme, density). The repo is served over HTTP, as GitHub Pages
 * serves it, so a path that only works from file:// fails here too. From 4.6.0 to 4.7.0 the live docs rendered blank
 * behind a SyntaxError while every other check passed. Run via `npm run test:browser`. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.md': 'text/markdown'
};

let server = null;
let origin = '';
before(async () => {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const body = await readFile(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
      res.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

/* Content drawn: more than the page chrome, and the main column is not empty. */
const drawn = (p, sel) => p.evalJS(`(() => { const m = document.querySelector(${JSON.stringify(sel)}); return m !== null && m.getBoundingClientRect().height > 600 && m.textContent.trim().length > 2000; })()`);
const settle = (p) => p.evalJS('new Promise((r) => setTimeout(r, 400))');

test('docs/index.html loads clean, draws every section, and stays clean through language, theme and density', { skip }, async () => {
  await withPage(`${origin}/docs/index.html`, async (p) => {
    await p.setViewport(1400, 1000);
    await settle(p);
    assert.deepEqual(p.errors, [], 'errors while loading');
    assert.equal(await drawn(p, 'main'), true, 'the main column is empty');
    assert.ok(await p.evalJS(`document.querySelectorAll('section[id^="sec-"]').length`) > 40, 'the sections were not drawn');
    for (const sel of ['#lang', '#lang', '#theme', '#theme', '#density', '#density', '#density']) {
      await p.clickCenter(sel);
      await settle(p);
    }
    assert.deepEqual(p.errors, [], 'errors after the docs controls');
  });
});

test('docs/reference-screen.html loads clean and draws its screen', { skip }, async () => {
  await withPage(`${origin}/docs/reference-screen.html`, async (p) => {
    await p.setViewport(1400, 1000);
    await settle(p);
    assert.deepEqual(p.errors, [], 'errors while loading');
    assert.equal(await drawn(p, 'body'), true, 'the page is empty');
  });
});
