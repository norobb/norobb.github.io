/* Newest commits on /now, straight from GitHub. Public repos only; cached 15 minutes because GitHub allows 60 anonymous requests an hour. */
(async () => {
  const box = document.getElementById('commits'), list = document.getElementById('commits-list'), status = document.getElementById('commits-status');
  const KEY = 'norobb-commits', API = 'https://api.github.com';
  const get = async (path) => { const r = await fetch(API + path); if (!r.ok) throw new Error(r.status); return r.json(); };
  box.hidden = false;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  let commits = cached?.commits;
  if (!(Date.now() - cached?.at < 9e5)) {
    try {
      // shortcut: the 5 last pushed repos (6 requests); raise if busy days hide projects
      const repos = (await get('/users/norobb/repos?sort=pushed&per_page=5'));
      const found = await Promise.allSettled(repos.map(async (repo) =>
        (await get(`/repos/norobb/${repo.name}/commits?author=norobb&per_page=3`)).map((c) => (
          { repo: repo.name, url: c.html_url, date: c.commit.author.date, msg: c.commit.message.split('\n')[0] }))));
      const fresh = found.flatMap((f) => f.value || []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 8);
      if (!fresh.length) throw new Error('empty');
      commits = fresh;
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), commits })); } catch { /* storage blocked */ }
    } catch { /* offline or rate limit: an older list is better than none */ }
  }
  if (!commits) { status.textContent = tr('GitHub is not answering right now. The link at the bottom has everything.', 'GitHub antwortet gerade nicht. Der Link unten hat alles.'); return; }
  const day = new Intl.DateTimeFormat(LANG === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' });
  const el = (tag, props) => Object.assign(document.createElement(tag), props); // textContent only: messages are not markup
  list.replaceChildren(...commits.map((c) => {
    const a = el('a', { href: c.url });
    a.append(el('span', { className: 'commits__repo', textContent: c.repo }),
      el('time', { dateTime: c.date, textContent: day.format(new Date(c.date)) }),
      el('span', { className: 'commits__msg', textContent: c.msg }));
    const li = el('li'); li.append(a); return li;
  }));
  status.textContent = '';
})();
