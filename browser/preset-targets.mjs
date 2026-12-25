/* Targets for the identity preset scenarios (spec §10.2), written once for every preset.
 *
 * Builds the Vue and React preset apps with Vite and publishes the Blazor one, into temporary directories,
 * serves each output and the repository over HTTP, and hands a scenario the URL of its page on each target:
 *   vanilla       http  /presets/<name>/
 *   vanilla-file  file  presets/<name>/index.html, the way an agent opens it from node_modules
 *   vue, react    http  /<name>.html in the built app
 *   blazor        http  /<name>.html in the published app
 * The repository server also answers `?as-copied` on a preset page with the page as an app holds it after
 * copying: the demo bar's script tag and the one marked hook line removed (Task 7).
 *
 * ponytail: every spec process builds its own copy. With several preset-*.mjs running at once, share one
 * build behind a lock when the suite gets slow. */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(HERE);
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.dat': 'application/octet-stream', '.md': 'text/markdown',
};

export const STACKS = ['vanilla', 'vanilla-file', 'vue', 'react', 'blazor'];

const noChrome = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const noDotnet = spawnSync('dotnet', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'no dotnet SDK' : false;

/** Why a stack's tests skip on this machine, or false when they run. */
export function skipFor(stack) {
  if (!STACKS.includes(stack)) throw new Error(`skipFor: unknown stack "${stack}", expected one of ${STACKS.join(', ')}`);
  return noChrome || (stack === 'blazor' ? noDotnet : false);
}

/** A preset page as an app holds it after copying: no demo bar script, no marked hook line. */
export function asCopied(html) {
  return html.split('\n').filter((l) => !l.includes('demo-bar.js') && !l.includes('// demo: delete when copying')).join('\n');
}

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} (in ${cwd}) exited ${r.status}, signal ${r.signal}, spawn error ${r.error}\n${r.stdout}\n${r.stderr}`);
  }
}

/** Build `app` into `out`, a directory the caller made and owns (so it is removed even when the build throws). */
function buildVite(app, out) {
  const cwd = join(REPO, 'examples', app);
  const vite = join(cwd, 'node_modules', '.bin', 'vite');
  if (!existsSync(vite)) throw new Error(`examples/${app} is not installed: run npm ci --prefix examples/${app}`);
  run(vite, ['build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], cwd);
}

/** Publish the Blazor preset app into `out`, a directory the caller made and owns. */
function publishBlazor(out) {
  run('dotnet', ['publish', join(REPO, 'examples', 'blazor-presets'), '-c', 'Release', '-o', out, '-v', 'quiet', '--nologo'], REPO);
}

/** Serve `dir` on a free port. A path ending in / serves its index.html. `rewrite(path, query, body)`
 *  may change an HTML body before it is sent. */
async function serve(dir, rewrite) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      const rel = decodeURIComponent(url.pathname);
      const path = normalize(join(dir, rel.endsWith('/') ? rel + 'index.html' : rel));
      if (path !== dir && !path.startsWith(dir + sep)) { res.writeHead(403).end(); return; }
      const body = await readFile(path);
      const type = TYPES[extname(path)] ?? 'application/octet-stream';
      const sent = type === 'text/html' ? rewrite(path, url.searchParams, body.toString('utf8')) : body;
      res.writeHead(200, { 'content-type': type }).end(sent);
    } catch (e) {
      const status = e instanceof URIError ? 400 : e.code === 'ENOENT' ? 404 : 500;
      res.writeHead(status).end(String(e.code ?? e));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(() => r())) };
}

/** Build and serve what `stacks` need for preset `name`. Call once, in `before`. When a build or a server
 *  fails, everything already started is closed and removed before the original error is rethrown. */
export async function presetTargets(name, stacks) {
  const servers = [];
  const temps = [];
  const origins = {};
  const keep = (html) => html;
  const close = async () => {
    await Promise.all(servers.map((s) => s.close()));
    for (const t of temps) rmSync(t, { recursive: true, force: true });
  };
  try {
    if (stacks.includes('vanilla')) {
      const s = await serve(REPO, (path, query, html) => (query.has('as-copied') ? asCopied(html) : keep(html)));
      servers.push(s);
      origins.vanilla = s.origin;
    }
    for (const [stack, app] of [['vue', 'vue-presets'], ['react', 'react-presets']]) {
      if (!stacks.includes(stack)) continue;
      const out = mkdtempSync(join(tmpdir(), `${app}-`));
      temps.push(out);
      buildVite(app, out);
      const s = await serve(out, (path, query, html) => keep(html));
      servers.push(s);
      origins[stack] = s.origin;
    }
    if (stacks.includes('blazor')) {
      const out = mkdtempSync(join(tmpdir(), 'blazor-presets-'));
      temps.push(out);
      publishBlazor(out);
      const s = await serve(join(out, 'wwwroot'), (path, query, html) => keep(html));
      servers.push(s);
      origins.blazor = s.origin;
    }
  } catch (e) {
    await close();
    throw e;
  }
  const page = pathToFileURL(join(REPO, 'presets', name, 'index.html')).href;
  return {
    url(stack, query) {
      if (query !== '' && !query.startsWith('?')) throw new Error(`url: query must be '' or start with ?, got "${query}"`);
      if (stack === 'vanilla-file') return page + query;
      if (origins[stack] === undefined) throw new Error(`url: stack "${stack}" was not built (asked for ${stacks.join(', ')})`);
      return stack === 'vanilla' ? `${origins.vanilla}/presets/${name}/${query}` : `${origins[stack]}/${name}.html${query}`;
    },
    close,
  };
}
