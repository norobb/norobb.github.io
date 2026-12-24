/* /now, live from GitHub: newest commits, the projects pushed last, the date. The HTML text stays if GitHub does not answer. */
(() => {
  const $ = (s) => document.querySelector(s);
  const link = (href, textContent) => ghEl('a', { className: 'text-link', href, textContent });

  function projects(repos) {
    const time = $('.now__date time');
    time.dateTime = repos[0].pushed_at;
    time.textContent = ghDay(repos[0].pushed_at, 'long');
    $('.now__cards').replaceChildren(...repos.slice(0, 3).map((r) => ghEl('li', {}, ghEl('div', { className: 'more__item' },
      ghEl('h2', { className: 'more__name', textContent: r.name }),
      ghEl('p', { textContent: r.description || r.language || '' }),
      ghEl('p', {}, link(r.html_url, tr(`Last push ${ghDay(r.pushed_at)}`, `Letzter Push ${ghDay(r.pushed_at)}`)))))));
    $('#now-also').replaceChildren(...repos.slice(3, 7).flatMap((r, i) => [i ? ', ' : '', link(r.html_url, r.name)]), '.');
  }

  async function commits(repos) {
    // shortcut: the 5 repos pushed last (one request each); raise if busy days hide projects
    const found = await Promise.allSettled(repos.slice(0, 5).map(async ({ name }) =>
      (await ghGet(`/repos/norobb/${name}/commits?author=norobb&per_page=5`)).data
        .filter((c) => c.parents.length < 2) // no merge commits
        .map((c) => ({ name, url: c.html_url, date: c.commit.author.date, msg: c.commit.message.split('\n')[0] }))));
    const newest = found.flatMap((f) => f.value || []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 8);
    if (!newest.length) throw new Error('no commits');
    $('#commits-list').replaceChildren(...newest.map((c) => ghEl('li', {}, ghEl('a', { href: c.url },
      ghEl('span', { className: 'commits__repo', textContent: c.name }),
      ghEl('time', { dateTime: c.date, textContent: ghDay(c.date) }),
      ghEl('span', { className: 'commits__msg', textContent: c.msg })))));
  }

  async function load() {
    try {
      const repos = (await ghRepos()).filter((r) => r.name !== 'norobb'); // the profile README is not a project
      projects(repos);
      await commits(repos);
      $('#commits-status').textContent = '';
    } catch {
      if (!$('#commits-list').children.length) $('#commits-status').textContent = tr('GitHub is not answering right now. The link at the bottom has everything.', 'GitHub antwortet gerade nicht. Der Link unten hat alles.');
    }
  }
  $('#commits').hidden = false;
  load();
  setInterval(() => { if (!document.hidden) load(); }, 301e3); // just after the cache runs out
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
