// Checks sw.js with a fake cache and network. Run: node check_sw.mjs
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';

const origin = 'https://example.test';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const href = (r) => new URL(typeof r === 'string' ? r : r.url, origin).href;
let store = [], online = true, body = 'v1'; // store keeps the order of puts, like a real Cache

const match = async (r, { ignoreSearch } = {}) => {
  const bare = (u) => (ignoreSearch ? u.split('?')[0] : u);
  return store.find(([u]) => bare(u) === bare(href(r)))?.[1].clone();
};
const put = async (r, res) => { store = [...store.filter(([u]) => u !== href(r)), [href(r), res]]; };
const cache = { put, addAll: async (list) => { for (const r of list) await put(r, new Response(body)); } };
const fetch = async () => { if (!online) throw new TypeError('offline'); return new Response(body); };
const on = {};
const self = { addEventListener: (name, fn) => { on[name] = fn; }, skipWaiting() {}, clients: { claim() {} } };
new Function('self', 'caches', 'fetch', 'location', 'Request', read('sw.js'))(
  self, { open: async () => cache, match }, fetch, { origin }, class { constructor(u) { this.url = href(u); } });

const visit = async (path, mode = 'navigate') => {
  let answer;
  on.fetch({ request: { url: href(path), method: 'GET', mode }, respondWith: (r) => { answer = r; } });
  return answer;
};
const see = async (path, version) => { online = true; body = version; await visit(path); online = false; };
const shown = async (path) => (await visit(path)).text();

let installed;
on.install({ waitUntil: (p) => { installed = p; } });
await installed;
body = 'not found';
await put('/404.html', new Response(body));

// offline shows the newest version seen, whatever the query was
await see('/?lang=de', 'v2');
await see('/', 'v3');
assert.equal(await shown('/?lang=de'), 'v3');
await see('/?lang=de', 'v4');
assert.equal(await shown('/'), 'v4');
await see('/devlog/?utm=x', 'v5');
assert.equal(await shown('/devlog/?lang=de'), 'v5');
assert.equal(store.filter(([u]) => new URL(u).pathname === '/').length, 1, 'one entry per page');
assert(store.some(([u]) => u.includes('css?f[]=')), 'the font CSS keeps its query');

assert.equal(await shown('/nope'), 'not found');

// /now without the slash goes to the cached /now/, so its relative paths stay right
await see('/now/', 'v6');
const moved = await visit('/now?lang=de');
assert.equal(moved.status, 302);
assert.equal(moved.headers.get('location'), `${origin}/now/?lang=de`);

// every page loads the script that registers the worker
assert(read('i18n.js').includes("register('/sw.js')"), 'i18n.js does not register the worker');
const devlog = readdirSync(new URL('devlog/', import.meta.url)).filter((f) => f.endsWith('.html'));
for (const page of ['index.html', '404.html', 'now/index.html', ...devlog.map((f) => `devlog/${f}`)]) {
  assert(/<script src="[./]*i18n\.js">/.test(read(page)), `${page} does not load i18n.js`);
}

console.log('sw ok');
