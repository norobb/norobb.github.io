/* language switch, English by default. Runs before every other script: main.js splits texts into spans, so they must be final by then.
   HTML: data-de holds the German content, data-de-<attr> a German attribute. JS: tr('English', 'Deutsch'). */
const LANG = (() => {
  const known = (v) => (v === 'de' || v === 'en' ? v : null);
  const asked = known(new URLSearchParams(location.search).get('lang'));
  try {
    if (asked) localStorage.setItem('norobb-lang', asked);
    return asked || known(localStorage.getItem('norobb-lang')) || 'en';
  } catch { return asked || 'en'; } // storage blocked: the link still works
})();
const tr = (en, de) => (LANG === 'de' ? de : en);

(() => {
  document.documentElement.lang = LANG;
  if (LANG === 'de') {
    for (const el of document.querySelectorAll('body *')) {
      for (const { name, value } of [...el.attributes]) if (name.startsWith('data-de-')) el.setAttribute(name.slice(8), value);
      if (el.hasAttribute('data-de')) el.innerHTML = el.dataset.de; // our own static markup from index.html
    }
  }

  // phones: the nav is a swipeable band, start it at the current page
  const here = document.querySelector('.nav-links [aria-current]');
  if (here) { const band = here.closest('ul'); band.scrollLeft = here.offsetLeft - (band.clientWidth - here.offsetWidth) / 2; }

  // switching reloads the page; a half-written message rides along
  const fields = [...document.querySelectorAll('#note-form :is(#nf-msg, #nf-from)')];
  try {
    const draft = JSON.parse(sessionStorage.getItem('norobb-draft'));
    sessionStorage.removeItem('norobb-draft');
    if (draft) fields.forEach((f) => { f.value = draft[f.id] || ''; });
  } catch { /* storage blocked */ }

  for (const b of document.querySelectorAll('[data-setlang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.setlang === LANG));
    b.addEventListener('click', () => {
      if (b.dataset.setlang === LANG) return;
      try {
        localStorage.setItem('norobb-lang', b.dataset.setlang);
        sessionStorage.setItem('norobb-draft', JSON.stringify(Object.fromEntries(fields.map((f) => [f.id, f.value]))));
      } catch { /* storage blocked: ?lang= carries the choice */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', b.dataset.setlang);
      location.replace(url);
    });
  }
})();
