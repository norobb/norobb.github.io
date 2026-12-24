// Checks github.js without the network. Run: node check_github.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const now = Date.now();
let calls = 0, online = true;
const store = new Map();
const caches = { open: async () => ({ match: async (u) => store.get(u)?.clone(), put: async (u, r) => { store.set(u, r); } }) };
const answer = [
  { tag_name: 'v1.0', published_at: '2026-01-01T00:00:00Z' }, { tag_name: '2.0-norobb', published_at: '2026-02-01T00:00:00Z' },
  { tag_name: 'nightly', prerelease: true, published_at: '2026-03-01T00:00:00Z' }];
const fetch = async () => { calls++; if (!online) throw new Error('offline'); return new Response(JSON.stringify(answer), { headers: { link: '<x?per_page=1&page=2>; rel="next", <x?per_page=1&page=79>; rel="last"' } }); };
const clock = { now: () => now + clock.skip, parse: Date.parse, skip: 0 };
const lib = new Function('caches', 'fetch', 'Date', 'globalThis', `${readFileSync(new URL('github.js', import.meta.url))}; return { ghGet, ghReleases, ghVersion, ghNotes };`)(caches, fetch, clock, { caches });

assert.deepEqual((await lib.ghReleases('a')).map(lib.ghVersion), ['2.0', '1.0']);
await lib.ghReleases('a');
assert.equal(calls, 1, 'fresh answers come from the cache');
clock.skip = 4e5; online = false;
assert.equal((await lib.ghGet('/repos/norobb/a/releases?per_page=100')).last, 79, 'an old answer is used when offline');
assert.equal(calls, 2, 'old answers are asked for again');
await assert.rejects(lib.ghGet('/other'));
assert.deepEqual(lib.ghNotes('Hi\n- **A** `b` [c](http://x)\r\n* d\n  text'), ['A b c', 'd']);
assert.deepEqual(lib.ghNotes(null), []);
console.log('github ok');
