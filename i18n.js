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

  // phones: the nav is a band that drifts by itself and can be swiped; a second copy of the links closes the loop
  const band = document.querySelector('.nav-links');
  if (band) {
    const first = band.firstElementChild, here = band.querySelector('[aria-current]');
    const copies = [...band.children].map((li) => li.cloneNode(true));
    copies.forEach((li) => { li.className = 'nav-links__copy'; li.ariaHidden = 'true'; li.firstElementChild.tabIndex = -1; });
    band.append(...copies);
    if (here) band.scrollLeft = here.offsetLeft - (band.clientWidth - here.offsetWidth) / 2;
    const drifts = matchMedia('(max-width: 40rem) and (prefers-reduced-motion: no-preference)');
    let x = band.scrollLeft, last = 0, rest = 1500, held = false; // rest: ms until it drifts again
    band.addEventListener('pointerdown', () => { held = true; });
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { if (held) { held = false; rest = 2500; } });
    requestAnimationFrame(function drift(now) {
      const dt = Math.min(now - last, 50);
      last = now;
      requestAnimationFrame(drift);
      if (!drifts.matches || scrollY > 200) return;
      if (Math.abs(band.scrollLeft - x) > 2) { x = band.scrollLeft; rest = 2500; } // swiped, or still gliding
      if (held || band.matches(':has(:focus-visible)') || (rest -= dt) > 0) return;
      x = (x + dt * 0.022) % (copies[0].offsetLeft - first.offsetLeft); // 22px a second
      band.scrollLeft = x;
    });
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
