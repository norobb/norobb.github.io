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

  // phones: the nav is a winding trail (style.css), and a marker walks it as you scroll: one stop per section
  const trail = document.querySelector('.nav-links');
  if (trail) {
    const phone = matchMedia('(max-width: 40rem)');
    const links = [...trail.querySelectorAll('a')], here = links.findIndex((a) => a.hasAttribute('aria-current'));
    const stops = links.map((a) => a.getAttribute('href')).filter((h) => h.startsWith('#')).map((h) => document.querySelector(h));
    let raf = 0;
    const walk = () => {
      raf = 0;
      if (!phone.matches) return;
      const step = trail.firstElementChild.offsetWidth;
      let at = here, x = (here + 0.5) * step;
      if (here < 0) {
        // where each section starts, from the top of the page to its end; reached once it sits under the trail
        const y = [0, ...stops.map((el) => el.getBoundingClientRect().top + scrollY - 110), document.documentElement.scrollHeight - innerHeight];
        while (at + 1 < stops.length && scrollY >= y[at + 2]) at++;
        const t = Math.min(1, Math.max(0, (scrollY - y[at + 1]) / Math.max(1, y[at + 2] - y[at + 1])));
        x = at < 0 ? 16 + t * (step / 2 - 16) : (at + 0.5 + t * (at < stops.length - 1 ? 1 : 0.5)) * step;
        links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
      }
      links.forEach((a, i) => a.classList.toggle('is-passed', here < 0 && i <= at));
      const bend = Math.floor(x / step), u = x / step - bend;
      trail.style.setProperty('--x', `${x}px`);
      trail.style.setProperty('--y', `${(bend % 2 ? 1 : -1) * 28 * u * (1 - u)}px`); // the same curve as the drawn one
      trail.scrollLeft = x - trail.clientWidth / 2;
    };
    const queue = () => { raf ||= requestAnimationFrame(walk); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    addEventListener('load', queue);
    walk();
  }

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

// offline support: registered here because every page of the site loads this file
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
