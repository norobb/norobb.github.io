/* Adds the two newest releases of each project to the devlog, by date between the written entries. */
['dayflow-assistant', 'Outify', 'Untis_Neo'].forEach(async (repo) => {
  const name = { 'dayflow-assistant': 'Dayflow', Untis_Neo: 'Untis Neo' }[repo] || repo;
  const list = document.querySelector('.devlog__list');
  const releases = await ghReleases(repo).catch(() => []);
  for (const r of releases.slice(0, 2)) {
    const date = r.published_at.slice(0, 10);
    const card = ghEl('li', { className: 'jcard jcard--release' },
      ghEl('time', { dateTime: date, textContent: ghDay(r.published_at, 'long') }),
      ghEl('h2', {}, ghEl('a', { href: r.html_url, textContent: `${name} ${ghVersion(r)}` })));
    const notes = ghNotes(r.body).slice(0, 3);
    if (notes.length) card.append(ghEl('ul', {}, ...notes.map((textContent) => ghEl('li', { textContent }))));
    else card.append(ghEl('p', { textContent: tr('A new release, straight from GitHub.', 'Ein neues Release, direkt von GitHub.') }));
    const older = [...list.children].find((li) => li.querySelector('time').dateTime < date);
    list.insertBefore(card, older || null);
  }
});
