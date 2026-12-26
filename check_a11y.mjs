// Checks keyboard, contrast, reduced motion, mobile layout and lazy loading in a real browser. Run: node check_a11y.mjs
// Needs Node 22+ and a Chromium (CHROME=/path/to/chrome, else the Playwright cache) and the network for the CDN scripts.
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const read = (f) => readFileSync(join(root, f), 'utf8');
const PAGES = ['index.html', 'now/index.html', 'devlog/index.html', ...readdirSync(join(root, 'devlog')).filter((f) => /^\d.*\.html$/.test(f)).map((f) => `devlog/${f}`)];

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = join(homedir(), '.cache/ms-playwright');
  const dirs = existsSync(cache) ? readdirSync(cache).filter((d) => d.startsWith('chromium-')).sort().reverse() : [];
  return dirs.flatMap((d) => ['chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux-arm64/chrome'].map((p) => join(cache, d, p))).find(existsSync);
}
const bin = findChrome();
if (!bin) { console.error('no Chromium found, set CHROME=/path/to/chrome'); process.exit(1); }

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const body = readFileSync(join(root, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const profile = mkdtempSync(join(tmpdir(), 'a11y-'));
const chrome = spawn(bin, ['--headless=new', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const waiting = new Map();
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => {
  const { result } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
};
const until = async (expression) => { for (let i = 0; i < 60; i++) { if (await ev(expression)) return true; await sleep(100); } return false; };
const key = async (k, code, text) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code });
};
async function open(path, { width = 1280, reduce = false } = {}) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 700 : 800, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: base + path });
  assert.ok(await until(`location.href.startsWith(${JSON.stringify(base)}) && document.readyState === 'complete'`), `${path} did not load`);
  await sleep(500);
}
// contrast of an element's text against the first solid background behind it, opacity included
const RATIO = `((el) => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  let bg = 'white', alpha = 1;
  for (let p = el; p; p = p.parentElement) {
    const s = getComputedStyle(p); alpha *= s.opacity;
    if (bg === 'white' && s.backgroundColor !== 'rgba(0, 0, 0, 0)') bg = s.backgroundColor;
  }
  const lum = (...fills) => {
    for (const [f, a] of fills) { c.globalAlpha = a; c.fillStyle = f; c.fillRect(0, 0, 1, 1); }
    return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  };
  const back = lum([bg, 1]), front = lum([getComputedStyle(el).color, alpha]);
  return (Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05);
})`;

const failed = [];
async function check(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed.push(name); console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
}

try {
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(100);
    try {
      const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    } catch { /* not up yet */ }
  }
  assert.ok(target, `Chromium did not start: ${bin}`);
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); };
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  await send('Network.setBlockedURLs', { urls: ['*api.github.com*'] });

  await check('A: every journey card is reachable with reduced motion', async () => {
    await open('index.html', { reduce: true });
    const r = await ev(`(() => { const rail = document.querySelector('.journey__rail'), pin = document.querySelector('.journey__pin');
      rail.scrollLeft = 1e5;
      const card = rail.querySelector('li:last-child').getBoundingClientRect(), box = rail.getBoundingClientRect();
      return { scrolled: rail.scrollLeft, right: card.right - box.right, bottom: card.bottom - pin.getBoundingClientRect().bottom, tab: rail.tabIndex, role: rail.getAttribute('role'), name: rail.getAttribute('aria-labelledby') }; })()`);
    assert.ok(r.scrolled > 0, 'the rail does not scroll');
    assert.ok(r.right <= 1 && r.bottom <= 1, `last card is cut off (${r.right}, ${r.bottom})`);
    assert.deepEqual([r.tab, r.role, r.name], [0, 'region', 'journey-title']);
  });

  await check('B: no confetti with reduced motion', async () => {
    await open('index.html', { reduce: true });
    await ev(`['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'].forEach((key) => dispatchEvent(new KeyboardEvent('keydown', { key })))`);
    assert.equal(await ev(`document.querySelectorAll('.confetto').length`), 0);
  });

  await check('C: the skip link is the first tab stop and moves focus', async () => {
    for (const p of PAGES) {
      await open(p);
      await key('Tab', 9);
      assert.equal(await ev(`document.activeElement.className`), 'skip', `${p}: first tab stop`);
      await key('Enter', 13, '\r');
      assert.ok(await until(`!!document.activeElement.closest('main')`), `${p}: focus did not reach main`);
    }
    await open('index.html');
    await ev(`document.querySelector('.nav-links a[href="#untis"]').focus()`);
    await key('Enter', 13, '\r');
    assert.ok(await until(`document.activeElement.id === 'untis'`), 'focus stayed behind after an anchor link');
  });

  await check('D: focus stays in the Untis playground', async () => {
    await open('index.html');
    const active = () => ev(`document.activeElement === document.body ? 'body' : document.activeElement.className`);
    const press = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); b.focus(); b.click(); })()`);
    await press('#grades-list button');
    assert.equal(await active(), 'grades__g', 'after removing a grade');
    await press('.tt__lesson');
    await press('#tt-detail .btn');
    assert.equal(await active(), 'tab', 'after hiding a subject');
    await press('#tt-hidden button');
    assert.equal(await active(), 'tt__lesson', 'after showing it again');
  });

  await check('E: text contrast is at least 4.5:1', async () => {
    await open('index.html', { reduce: true });
    await ev(`document.querySelector('.tt__lesson.is-out').click(); document.querySelector('.lyrics__lines li:nth-child(2)')?.classList.add('is-now')`);
    await sleep(800);
    assert.ok(await ev(`!!document.querySelector('.lyrics__lines li.is-now ~ li')`), 'no lyric lines to measure');
    const low = await ev(`[...document.querySelectorAll('.steps li:not(.is-active) :is(button, p), .lyrics__lines li.is-now ~ li, .lyrics__lines li.is-now ~ li .lyrics__t, .tt__note.is-out')]
      .map((el) => [el.className || el.tagName, +${RATIO}(el).toFixed(2)]).filter(([, r]) => r < 4.5)`);
    assert.deepEqual(low, []);
  });

  await check('F: screen readers hear the demo only after a click', async () => {
    await open('index.html');
    const live = () => ev(`document.querySelector('#df-out').getAttribute('aria-live')`);
    assert.equal(await live(), 'off');
    await ev(`document.querySelector('[data-scene="1"]').click()`);
    assert.equal(await live(), 'polite');
    assert.equal(await ev(`document.querySelector('.close__name').getAttribute('role')`), 'img');
  });

  await check('G: 320 px: pause button, phone tags and footer links', async () => {
    await open('index.html?lang=de', { width: 320 });
    await ev(`document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('.stage3d').scrollIntoView()`);
    await sleep(1500);
    const r = await ev(`(() => { const size = (e) => { const b = e.getBoundingClientRect(); return [Math.round(e.offsetWidth), Math.round(e.offsetHeight)]; };
      return { pause: size(document.querySelector('#df-pause')),
        out: [...document.querySelectorAll('.tag3d')].filter((t) => { const b = t.getBoundingClientRect(); return b.left < 0 || b.right > 320; }).map((t) => t.textContent),
        low: [...document.querySelectorAll('.footer__links a')].filter((a) => a.getBoundingClientRect().height < 24).length }; })()`);
    assert.deepEqual(r, { pause: [40, 40], out: [], low: 0 });
  });

  await check('I: phone trail: a tap on Outify brings section, marker and label together', async () => {
    await open('index.html', { width: 390 });
    await ev(`document.querySelector('.nav-links a[href="#outify"]').click()`);
    assert.ok(await until(`document.querySelector('.nav-links [aria-current]')?.hash === '#outify'`), 'Outify is not marked');
    await sleep(1500);
    const r = await ev(`(() => { const t = document.querySelector('.nav-links'), a = t.querySelector('[aria-current]').getBoundingClientRect();
      return { off: Math.abs(parseFloat(t.style.getPropertyValue('--x')) - t.scrollLeft - (a.left + a.width / 2)), left: a.left, right: a.right,
        nav: document.querySelector('.mast-nav').getBoundingClientRect().bottom, title: document.querySelector('#outify-title').getBoundingClientRect().top }; })()`);
    assert.ok(r.off < 30 && r.left >= 0 && r.right <= 390, `marker or label is off (${JSON.stringify(r)})`);
    assert.ok(r.title > r.nav, `the trail covers the heading (${JSON.stringify(r)})`);
  });

  await check('J: Longcut race: starts, stops cleanly, and with reduced motion only tells the result', async () => {
    const go = `document.querySelector('#longcut').scrollIntoView(); document.querySelector('#lc-from').hidden`;
    const race = `document.querySelector('#lc-race').click()`, on = `document.querySelector('#lc-map').classList.contains('is-race')`;
    for (const reduce of [false, true]) {
      await open('index.html?lang=en', { reduce });
      assert.ok(await until(`!(() => { ${go.replace('; document', '; return document')} })()`), 'the map did not load');
      await ev(race);
      assert.equal(await ev(on), !reduce);
      if (reduce) assert.match(await ev(`document.querySelector('#lc-facts').textContent`), /Direct was there first/);
      else {
        await sleep(600);
        assert.match(await ev(`document.querySelector('#lc-canvas').style.transform`), /rotateX/);
        await ev(`document.querySelector('[data-kind="direct"]').click()`);
        assert.equal(await ev(`${on} || document.querySelector('#lc-canvas').style.transform !== ''`), false, 'the race did not stop');
      }
    }
  });

  await check('K: the long trip opens as a dialog, Escape puts everything back and counts the egg', async () => {
    await open('index.html?egg=umweg', { reduce: true });
    assert.ok(await until(`!!document.querySelector('.lc__trip[open]')`), 'the trip did not start');
    assert.equal(await ev(`document.activeElement.id`), 'lc-sky');
    await key('Escape', 27);
    assert.ok(await until(`!document.querySelector('.lc__trip')`), 'Escape did not close it');
    assert.equal(await ev(`document.querySelector('#lc-sky').parentElement.className`), 'lc__sky');
    assert.match(await ev(`localStorage.getItem('norobb-eggs')`), /umweg/);
  });

  await check('H: no CSS @import, images below the fold load lazily', async () => {
    assert.ok(!/@import/.test(read('style.css')), 'style.css uses @import');
    for (const p of [...PAGES, '404.html']) assert.match(read(p), /tokens\.css[^]*base\.css[^]*style\.css/, p);
    const eager = (read('index.html').match(/<img [^>]*(untis-timetable|outify-logo)[^>]*>/g) || []).filter((t) => !t.includes('loading="lazy"'));
    assert.deepEqual(eager, []);
  });
} finally {
  ws?.close();
  chrome.kill();
  server.close();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
if (failed.length) { console.error(`${failed.length} failed`); process.exit(1); }
console.log('a11y ok');
