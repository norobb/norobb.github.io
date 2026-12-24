/* GitHub data for every page. Answers are kept 5 minutes (GitHub allows 60 anonymous requests an hour) and reused when GitHub does not answer. */
async function ghGet(path) {
  const url = `https://api.github.com${path}`;
  const read = async (r) => ({ data: await r.json(), last: Number(r.headers.get('link')?.match(/page=(\d+)>; rel="last"/)?.[1]) || null });
  const cache = await globalThis.caches?.open('github').catch(() => null); // not named norobb-*: sw.js clears those
  const hit = await cache?.match(url).catch(() => null);
  if (hit && Date.now() - hit.headers.get('x-at') < 3e5) return read(hit);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const fresh = new Response(await r.blob(), { headers: { link: r.headers.get('link') || '', 'x-at': Date.now() } });
    await cache?.put(url, fresh.clone()).catch(() => {});
    return await read(fresh);
  } catch (err) {
    if (hit) return read(hit);
    throw err;
  }
}
// every public repo, last pushed first
const ghRepos = async () => (await ghGet('/users/norobb/repos?sort=pushed&per_page=100')).data;
// finished releases, newest first (GitHub's own order is by commit date)
const ghReleases = async (repo) => (await ghGet(`/repos/norobb/${repo}/releases?per_page=100`)).data
  .filter((r) => !r.draft && !r.prerelease).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
const ghVersion = (release) => release.tag_name.replace(/^v|-norobb$/g, '');
// the bullet points of release notes as plain text
const ghNotes = (body) => (body || '').split(/\r?\n/).filter((l) => /^[-*] /.test(l))
  .map((l) => l.slice(2).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').trim());
const ghDay = (iso, month = 'short') => new Intl.DateTimeFormat(LANG === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month, ...(month === 'long' && { year: 'numeric' }) }).format(new Date(iso));
// text goes in as textContent, never as markup
const ghEl = (tag, props, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
