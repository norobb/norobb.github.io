const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 60rem)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- smooth scrolling ---------- */
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const t = $(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { offset: -16 });
    // we took over the jump, so move keyboard focus along
    t.tabIndex = -1;
    t.focus({ preventScroll: true });
  }));
}

/* ---------- headline letters ---------- */
$$('.split').forEach((el) => {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  let i = 0;
  const ws = text.split(' ');
  ws.forEach((word, w) => {
    const wrap = document.createElement('span');
    wrap.className = 'word';
    wrap.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const s = document.createElement('span');
      s.className = 'char';
      s.style.setProperty('--i', i++);
      s.textContent = ch;
      wrap.append(s);
    }
    el.append(wrap);
    if (w < ws.length - 1) el.append(' ');
  });
});

/* ---------- about words ---------- */
const words = [];
$$('.words').forEach((el) => {
  const parts = el.textContent.split(' ');
  el.textContent = '';
  parts.forEach((p, i) => {
    const s = document.createElement('span');
    s.className = 'w';
    s.textContent = p;
    el.append(s);
    if (i < parts.length - 1) el.append(' ');
    words.push(s);
  });
});

/* ---------- marquee rows ---------- */
const rows = $$('.marquee__row').map((row) => {
  row.innerHTML += row.innerHTML + row.innerHTML; // three copies so the loop never shows a gap
  return { row, dir: Number(row.dataset.dir), x: 0, third: 0 };
});

/* ---------- layout cache: measured on resize, never during scroll ---------- */
const els = {
  progress: $('.progress'), hero: $('.hero'),
  untisTrack: $('.untis__track'), phone: $('.phone3d'), steps: $$('.steps li'), screens: $$('.phone3d__body img'),
  journey: $('.journey'), rail: $('.journey__rail'), track: $('.journey__track'),
  about: $('.about'), close: $('.close'), letters: $$('.close__name span'),
  demo: $('#df-demo'),
};
const box = {};
function measure() {
  box.wide = wide.matches;
  // size the horizontal journey's pin track first, then read positions
  const shift = Math.max(0, els.track.scrollWidth - innerWidth + 64);
  els.journey.style.height = box.wide && !reduced ? `${innerHeight + shift}px` : '';
  // a rail that scrolls by itself has to be reachable by keyboard
  els.rail.tabIndex = (!box.wide || reduced) && els.rail.scrollWidth > els.rail.clientWidth ? 0 : -1;
  const y = window.scrollY;
  const top = (el) => el.getBoundingClientRect().top + y;
  box.vh = innerHeight;
  box.doc = document.documentElement.scrollHeight - innerHeight;
  box.hero = els.hero.offsetHeight;
  box.untis = { top: top(els.untisTrack), h: els.untisTrack.offsetHeight };
  box.journey = { top: top(els.journey), h: els.journey.offsetHeight, shift };
  box.about = { top: top(els.about), h: els.about.offsetHeight };
  box.close = { top: top(els.close), h: els.close.offsetHeight };
  rows.forEach((r) => { r.third = r.row.scrollWidth / 3; });
}
// progress of an element through the viewport: 0 entering at the bottom, 1 leaving at the top
const through = (b, y) => clamp((y + box.vh - b.top) / (box.vh + b.h));
// progress through a pinned track: 0 when it sticks, 1 when it lets go
const pinned = (b, y) => clamp((y - b.top) / Math.max(1, b.h - box.vh));

/* ---------- scroll-linked frame ---------- */
let step = -1, lit = -1, velocity = 0, lastY = window.scrollY;
const smooth = { untis: 0, journey: 0 };
function setStep(i) {
  if (i === step) return;
  step = i;
  els.steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
  els.screens.forEach((s, k) => s.classList.toggle('is-active', k === i));
}

function frame(dt) {
  const y = window.scrollY;
  velocity = lerp(velocity, y - lastY, 0.25);
  lastY = y;
  els.progress.style.transform = `scaleX(${box.doc > 0 ? (y / box.doc).toFixed(4) : 0})`;

  const uq = box.wide ? pinned(box.untis, y) : clamp((through(box.untis, y) - 0.2) / 0.6);
  setStep(Math.min(2, Math.floor(uq * 3)));
  if (reduced) return;

  // ease towards the target so jumps in scroll position never snap
  const k = 1 - Math.pow(0.0005, dt);
  smooth.untis = lerp(smooth.untis, uq, k);
  els.phone.style.setProperty('--q', smooth.untis.toFixed(4));

  els.hero.style.setProperty('--exit', clamp(y / (box.hero * 0.8)).toFixed(3));

  if (box.wide) {
    smooth.journey = lerp(smooth.journey, pinned(box.journey, y), k);
    els.track.style.transform = `translate3d(${(-smooth.journey * box.journey.shift).toFixed(1)}px,0,0)`;
  }

  const a = clamp((through(box.about, y) - 0.15) / 0.4);
  const n = Math.round(a * words.length);
  if (n !== lit) { lit = n; words.forEach((w, i) => w.classList.toggle('is-lit', i < n)); }

  const c = through(box.close, y);
  els.letters.forEach((l, i) => {
    const t = clamp((c - 0.12 - i * 0.035) / 0.22);
    l.style.transform = `translate3d(0,${((1 - t) * 0.4).toFixed(3)}em,0) rotateX(${((1 - t) * -95).toFixed(1)}deg)`;
    l.style.opacity = (0.15 + t * 0.85).toFixed(3);
  });

  // marquee: steady drift, faster with scroll speed
  const speed = 60 + Math.min(Math.abs(velocity), 80) * 10;
  for (const r of rows) {
    if (!r.third) continue;
    r.x -= r.dir * speed * dt;
    if (r.x <= -r.third) r.x += r.third;
    if (r.x > 0) r.x -= r.third;
    r.row.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0)`; // no skew: changing it re-rasters the big glyphs every frame in Firefox
  }
}

let prev = performance.now();
function raf(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  lenis?.raf(now);
  frame(dt);
  requestAnimationFrame(raf);
}

measure();
let mTimer = 0;
const remeasure = () => { clearTimeout(mTimer); mTimer = setTimeout(measure, 120); };
addEventListener('resize', remeasure);
addEventListener('load', measure);
document.fonts?.ready.then(measure);
if (reduced) {
  words.forEach((w) => w.classList.add('is-lit'));
  addEventListener('scroll', () => frame(0), { passive: true });
  frame(0);
} else {
  requestAnimationFrame(raf);
}

/* ---------- Untis steps: a click scrolls to where that screen shows ---------- */
$$('.steps__go').forEach((b, k) => b.addEventListener('click', () => {
  const q = (k + 0.5) / 3, u = box.untis;
  const y = box.wide ? u.top + q * (u.h - box.vh) : (0.2 + 0.6 * q) * (box.vh + u.h) - box.vh + u.top;
  if (lenis) lenis.scrollTo(y); else scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
}));

/* ---------- my local time (Germany and Spain share a clock) ---------- */
const clockEl = $('#noah-time');
function clock() {
  const now = new Date(), zone = { timeZone: 'Europe/Berlin' };
  const t = now.toLocaleTimeString('en-GB', { ...zone, hour: '2-digit', minute: '2-digit' });
  const h = Number(t.slice(0, 2)), weekend = /Sat|Sun/.test(now.toLocaleDateString('en-GB', { ...zone, weekday: 'short' }));
  const what = h < 7 ? tr('so I’m asleep, or should be', 'also schlafe ich, oder sollte es')
    : h < 14 && !weekend ? tr('so I’m probably at school', 'also bin ich wahrscheinlich in der Schule')
    : h < 19 ? tr('so I’m probably out or tinkering', 'also bin ich wahrscheinlich unterwegs oder bastle')
    : h < 23 ? tr('so I’m probably coding', 'also programmiere ich wahrscheinlich') : tr('so I’m coding when I should be asleep', 'also programmiere ich, obwohl ich schlafen sollte');
  clockEl.textContent = tr(`It’s ${t} for me right now, ${what}.`, `Bei mir ist es gerade ${t}, ${what}.`);
}
if (clockEl) { clock(); setInterval(clock, 30000); }

/* ---------- reveal once: facts, chips, cards ---------- */
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('is-seen'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -15%' });
$$('.facts, .feature-chips, .more, .sleeves').forEach((el) => io.observe(el));

/* ---------- 3D tilt, eased ---------- */
$$('[data-tilt], [data-tilt-soft]').forEach((el) => {
  const amt = el.hasAttribute('data-tilt-soft') ? 0.5 : 1;
  const s = { rx: 0, ry: 0, tx: 0, ty: 0, run: false };
  const loop = () => {
    s.rx = lerp(s.rx, s.tx, 0.12); s.ry = lerp(s.ry, s.ty, 0.12);
    el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
    if (Math.abs(s.rx - s.tx) + Math.abs(s.ry - s.ty) > 0.02) requestAnimationFrame(loop); else s.run = false;
  };
  const kick = () => { if (!s.run) { s.run = true; requestAnimationFrame(loop); } };
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    s.tx = (py - 0.5) * -12 * amt; s.ty = (px - 0.5) * 16 * amt;
    el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    kick();
  });
  el.addEventListener('pointerleave', () => { s.tx = 0; s.ty = 0; kick(); });
});

/* ---------- Dayflow replay ---------- */
const SCENES = [
  {
    input: { kind: 'msg', text: tr('Hey, can you pick me up tomorrow at 17:30 at the train station? And please bring the documents.', 'Hey, kannst du mich morgen um 17:30 am Bahnhof abholen? Und bring bitte die Unterlagen mit.') },
    out: [['event', tr('Event', 'Termin'), tr('Pick-up at the train station', 'Am Bahnhof abholen'), tr('Tomorrow, 17:30', 'Morgen, 17:30')], ['task', tr('Task', 'Aufgabe'), tr('Bring the documents', 'Unterlagen mitbringen'), tr('Before 17:30', 'Vor 17:30')], ['remind', tr('Reminder', 'Erinnerung'), tr('Leave for the station', 'Zum Bahnhof losfahren'), tr('Tomorrow, 17:00', 'Morgen, 17:00')]],
  },
  {
    input: { kind: 'shot', lines: [tr('Dr. Stein Praxis', 'Praxis Dr. Stein'), tr('Checkup confirmed', 'Kontrolle bestätigt'), tr('Thursday, 11:30', 'Donnerstag, 11:30')] },
    out: [['event', tr('Event', 'Termin'), tr('Dentist checkup', 'Zahnarzt-Kontrolle'), tr('Thursday, 11:30, Dr. Stein Praxis', 'Donnerstag, 11:30, Praxis Dr. Stein')], ['remind', tr('Reminder', 'Erinnerung'), tr('Dentist in one hour', 'Zahnarzt in einer Stunde'), tr('Thursday, 10:30', 'Donnerstag, 10:30')]],
  },
  {
    input: { kind: 'voice', text: tr('Don’t forget, the presentation is due tomorrow and I still have two slides left.', 'Nicht vergessen, die Präsentation ist morgen fällig und mir fehlen noch zwei Folien.') },
    out: [['task', tr('Task', 'Aufgabe'), tr('Finish the last two slides', 'Die letzten zwei Folien fertig machen'), tr('Today', 'Heute')], ['insight', tr('Insight', 'Hinweis'), tr('Presentation deadline is tomorrow', 'Präsentation ist morgen fällig'), tr('Two tasks still open', 'Noch zwei Aufgaben offen')]],
  },
];
const dIn = $('#df-in'), dOut = $('#df-out'), tabs = $$('[data-scene]'), pauseBtn = $('#df-pause');
let scene = 0, paused = reduced, hovering = false, timer = 0, runId = 0;
const wait = (ms, id) => new Promise((res, rej) => { timer = setTimeout(() => (id === runId ? res() : rej()), ms); });

function cardEl([cls, kind, title, meta]) {
  const li = document.createElement('li');
  li.className = `card card--${cls}`;
  for (const [c, t] of [['card__kind', kind], ['card__title', title], ['card__meta', meta]]) {
    const s = document.createElement('span'); s.className = c; s.textContent = t; li.append(s);
  }
  return li;
}

async function play(i, instant = false) {
  const id = ++runId;
  clearTimeout(timer);
  scene = i;
  tabs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
  const sc = SCENES[i];
  dOut.replaceChildren();
  dIn.replaceChildren();
  els.demo.classList.remove('is-thinking');
  let target = null;
  if (sc.input.kind === 'shot') {
    const r = document.createElement('div');
    r.className = 'df-receipt';
    sc.input.lines.forEach((l, k) => { const p = document.createElement('p'); p.textContent = l; if (!k) p.className = 'df-receipt__head'; r.append(p); });
    dIn.append(r);
  } else {
    if (sc.input.kind === 'voice') {
      const wave = document.createElement('div');
      wave.className = 'df-wave';
      wave.setAttribute('aria-hidden', 'true');
      for (let k = 0; k < 22; k++) { const b = document.createElement('i'); b.style.setProperty('--h', (0.25 + Math.abs(Math.sin(k * 1.7)) * 0.75).toFixed(2)); b.style.setProperty('--k', k); wave.append(b); }
      dIn.append(wave);
    }
    target = document.createElement('p');
    target.className = 'df-msg';
    dIn.append(target);
  }
  try {
    if (target) {
      if (instant) target.textContent = sc.input.text;
      else for (const ch of sc.input.text) { target.textContent += ch; await wait(22, id); }
    }
    if (!instant) { els.demo.classList.add('is-thinking'); await wait(900, id); els.demo.classList.remove('is-thinking'); }
    for (const c of sc.out) {
      dOut.append(cardEl(c));
      if (!instant) await wait(380, id);
    }
    if (reduced) return;
    await wait(4200, id);
    while (paused || hovering) await wait(400, id);
    dOut.ariaLive = 'off'; // the loop would be read out forever
    play((scene + 1) % SCENES.length);
  } catch { /* a newer run took over */ }
}
tabs.forEach((t, k) => t.addEventListener('click', () => { dOut.ariaLive = 'polite'; play(k, reduced); }));
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.setAttribute('aria-pressed', String(paused));
  pauseBtn.setAttribute('aria-label', paused ? tr('Play the demo', 'Demo abspielen') : tr('Pause the demo', 'Demo anhalten'));
  els.demo.classList.toggle('is-paused', paused);
});
els.demo.addEventListener('pointerenter', () => { hovering = true; });
els.demo.addEventListener('pointerleave', () => { hovering = false; });
els.demo.addEventListener('focusin', () => { hovering = true; });
els.demo.addEventListener('focusout', () => { hovering = false; });
const demoIO = new IntersectionObserver(([e]) => { if (e.isIntersecting) { demoIO.disconnect(); play(0, reduced); } }, { threshold: 0.3 });
demoIO.observe(els.demo);

/* ---------- live numbers from GitHub (the baked-in values stay if this fails) ---------- */
const LANG_COLOUR = { Kotlin: 'kotlin', TypeScript: 'ts', Rust: 'rust' };
function gh(repo, els, repos) {
  const url = `/repos/norobb/${repo}`;
  const find = (k) => els.flatMap((el) => $$(`[data-gh="${k}"]`, el));
  const put = (k, v) => find(k).forEach((n) => { n.textContent = v; });
  // each request fails on its own, so one error leaves the other numbers live
  const count = (k, query) => {
    if (find(k).length) ghGet(`${url}/commits?${query}per_page=1`).then(({ last }) => { if (last) put(k, last); }).catch(() => {});
  };
  count('commits', '');
  count('mine', 'author=norobb&');
  if (find('release').length) ghReleases(repo).then((list) => {
    if (!list.length) return;
    const day = (r) => Date.parse(r.published_at.slice(0, 10));
    put('releases', list.length);
    put('release', ghVersion(list[0]));
    put('release-days', Math.round((day(list[0]) - day(list.at(-1))) / 864e5) + 1);
  }).catch(() => {});
  const bar = els.map((el) => $('.langbar', el)).find(Boolean);
  if (bar || find('top-language').length) ghGet(`${url}/languages`).then(({ data }) => {
    const sum = Object.values(data).reduce((a, b) => a + b, 0);
    if (!sum) return;
    const top = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, n]) => [name, Math.round((n / sum) * 100)]);
    put('top-language', `${top[0][1]}%`);
    if (!bar) return;
    const rest = 100 - top.reduce((a, [, n]) => a + n, 0);
    const parts = [...top, [tr('Other', 'Sonstiges'), rest]].filter(([, n]) => n > 0);
    const colour = (name) => LANG_COLOUR[name] || 'css';
    bar.setAttribute('aria-label', parts.map(([name, n]) => tr(`${name} ${n} percent`, `${name} ${n} Prozent`)).join(', '));
    bar.replaceChildren(...parts.map(([name, n]) => { const s = ghEl('span', { className: `langbar__seg langbar__seg--${colour(name)}` }); s.style.setProperty('--w', n); return s; }));
    bar.nextElementSibling.replaceChildren(...parts.map(([name, n]) => ghEl('li', {}, ghEl('i', { className: `k-${colour(name)}` }), `${name} ${n}%`)));
  }).catch(() => {});
  repos.then((all) => {
    const info = all.find((r) => r.name === repo);
    if (!info) return;
    const n = info.stargazers_count;
    put('stars', n ? tr(`${n} star${n === 1 ? '' : 's'}`, `${n} Stern${n === 1 ? '' : 'e'}`) : '');
    const days = Math.round((Date.now() - new Date(info.pushed_at)) / 864e5);
    put('updated', days === 0 ? tr('Fresh code, pushed today.', 'Frischer Code, heute gepusht.')
      : days === 1 ? tr('Last push yesterday, still warm.', 'Letzter Push gestern, noch warm.')
      : days < 14 ? tr(`Last push ${days} days ago.`, `Letzter Push vor ${days} Tagen.`)
      : tr(`Last push ${days} days ago. Resting, not abandoned.`, `Letzter Push vor ${days} Tagen. Macht Pause, ist nicht aufgegeben.`));
  }).catch(() => {});
}
// one list request covers stars and last push for every repo
const repoList = ghRepos();
const ghCards = {};
$$('[data-repo]').forEach((el) => (ghCards[el.dataset.repo] ||= []).push(el));
Object.entries(ghCards).forEach(([repo, els]) => gh(repo, els, repoList));

/* ---------- Dayflow journey: releases newer than the written cards add themselves ---------- */
ghReleases('dayflow-assistant').then((list) => {
  const newest = $$('time', els.track).at(-1).dateTime;
  const fresh = list.filter((r) => r.published_at.slice(0, 10) > newest).reverse();
  const colours = ['pear', 'mint', 'coral', 'blue'];
  $('.jcard--next', els.track).before(...fresh.map((r, i) => ghEl('li', { className: `jcard jcard--${colours[i % 4]}` },
    ghEl('time', { dateTime: r.published_at.slice(0, 10), textContent: ghDay(r.published_at) }),
    ghEl('h3', { textContent: `Dayflow ${ghVersion(r)}` }),
    ghEl('p', { className: 'jcard__note', textContent: ghNotes(r.body)[0] || '' }))));
  if (fresh.length) measure();
}).catch(() => {});

/* ---------- toybox ---------- */
const STACK = {
  kotlin: ['Kotlin', tr(' runs the Dayflow Android app and my native Untis app.', ' läuft in der Dayflow-Android-App und in meiner nativen Untis-App.')],
  dart: ['Flutter', tr(' and Dart are what Untis Neo is made of.', ' und Dart sind das, woraus Untis Neo besteht.')],
  ts: ['TypeScript', tr(' with React powers the Dayflow web demo.', ' mit React treibt die Dayflow-Web-Demo an.')],
  js: ['JavaScript', tr(' is my Navigium helper, a userscript for the vocab trainer.', ' ist mein Navigium-Helfer, ein Userscript für den Vokabeltrainer.')],
  c: [tr('C and C++', 'C und C++'), tr(' go on microcontrollers, like my ESP32 security key.', ' laufen auf Mikrocontrollern, wie meinem ESP32-Sicherheitsschlüssel.')],
  swift: ['Swift', tr(' made Googly Eyes for iPhone and Mac, which now runs on Android and Linux too.', ': damit habe ich Googly Eyes für iPhone und Mac gebaut, läuft jetzt auch auf Android und Linux.')],
};
const out = $('#stack-out');
const toybox = $('#toybox');
const toys = $$('.toy', toybox);
toys.forEach((t) => t.addEventListener('click', (e) => {
  if (!t.dataset.dragged) { const [name, rest] = STACK[t.dataset.lang]; const m = document.createElement('mark'); m.textContent = name; out.replaceChildren(m, rest); }
  delete t.dataset.dragged;
  e.preventDefault();
}));

function physics() {
  const { Engine, Bodies, Body, Composite } = window.Matter;
  const engine = Engine.create({ gravity: { y: 1.1 } });
  toybox.classList.add('is-physics');
  let W = toybox.clientWidth, H = toybox.clientHeight, walls = [];
  function buildWalls() {
    Composite.remove(engine.world, walls);
    W = toybox.clientWidth; H = toybox.clientHeight;
    const t = 200;
    walls = [
      Bodies.rectangle(W / 2, H + t / 2, W + 2 * t, t, { isStatic: true }),
      Bodies.rectangle(-t / 2, H / 2 - 800, t, H * 2 + 1600, { isStatic: true }),
      Bodies.rectangle(W + t / 2, H / 2 - 800, t, H * 2 + 1600, { isStatic: true }),
    ];
    Composite.add(engine.world, walls);
  }
  buildWalls();
  const bodies = toys.map((el, i) => {
    const w = el.offsetWidth, h = el.offsetHeight;
    const b = Bodies.rectangle(W * (0.15 + 0.7 * ((i * 0.37) % 1)), -h * (1 + i * 1.4), w, h,
      { chamfer: { radius: h / 2 }, restitution: 0.45, friction: 0.08, frictionAir: 0.012, density: 0.002 });
    Body.setAngle(b, (i % 2 ? 1 : -1) * 0.4);
    Object.assign(b, { el, w, h });
    return b;
  });
  Composite.add(engine.world, bodies);

  let held = null, touched = false, tick = 0;
  // once the blocks have been moved and settle in A to Z order, eggs.js takes over the box
  const az = toys.map((t) => t.textContent).sort((a, b) => a.localeCompare(b)).join();
  // reading order: rows top to bottom, left to right inside a row, so a narrow phone box can hold the order in a few rows
  const reading = () => {
    const rows = [];
    for (const b of [...bodies].sort((p, q) => p.position.y - q.position.y)) {
      const row = rows.at(-1);
      if (row && b.position.y - row[0].position.y < b.h * 0.6) row.push(b); else rows.push([b]);
    }
    return rows.flatMap((r) => r.sort((p, q) => p.position.x - q.position.x)).map((b) => b.el.textContent).join();
  };
  const byX = () => [...bodies].sort((p, q) => p.position.x - q.position.x).map((b) => b.el.textContent).join();
  const sorted = () => !held && bodies.every((b) => b.speed < 0.2) && (byX() === az || reading() === az);
  toys.forEach((el, i) => {
    el.addEventListener('pointerdown', (e) => {
      const r = toybox.getBoundingClientRect();
      held = { b: bodies[i], x: e.clientX - r.left, y: e.clientY - r.top, moved: 0, el };
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-held');
    });
    el.addEventListener('pointermove', (e) => {
      if (!held || held.el !== el) return;
      const r = toybox.getBoundingClientRect();
      const nx = e.clientX - r.left, ny = e.clientY - r.top;
      held.moved += Math.abs(nx - held.x) + Math.abs(ny - held.y);
      held.x = nx; held.y = ny;
    });
    const drop = () => {
      if (!held || held.el !== el) return;
      if (held.moved > 6) { el.dataset.dragged = '1'; touched = true; }
      el.classList.remove('is-held');
      held = null;
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
  });

  let lastScroll = window.scrollY, inView = true;
  addEventListener('scroll', () => {
    const dv = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (Math.abs(dv) > 40 && inView) bodies.forEach((b) => Body.setVelocity(b, { x: b.velocity.x + (Math.random() - 0.5) * 5, y: -Math.min(Math.abs(dv) * 0.1, 12) }));
  }, { passive: true });
  new ResizeObserver(() => { buildWalls(); bodies.forEach((b) => { if (b.position.x > W) Body.setPosition(b, { x: W - b.w, y: b.position.y }); }); }).observe(toybox);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) loop(); }).observe(toybox);
  let id = 0;
  function loop() {
    cancelAnimationFrame(id);
    if (!inView) return;
    id = requestAnimationFrame(loop);
    if (held) {
      const b = held.b;
      Body.setVelocity(b, { x: (held.x - b.position.x) * 0.3, y: (held.y - b.position.y) * 0.3 });
      Body.setAngularVelocity(b, b.angularVelocity * 0.8);
    }
    Engine.update(engine, 1000 / 60);
    if (touched && ++tick % 20 === 0 && sorted()) { touched = false; toybox.dispatchEvent(new Event('abc')); }
    for (const b of bodies) b.el.style.transform = `translate3d(${(b.position.x - b.w / 2).toFixed(1)}px, ${(b.position.y - b.h / 2).toFixed(1)}px, 0) rotate(${b.angle.toFixed(3)}rad)`;
  }
  loop();
}
if (!reduced) {
  const pio = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || !window.Matter) return;
    pio.disconnect();
    physics();
  }, { rootMargin: '0px 0px -25%' });
  pio.observe(toybox);
}

/* ---------- copy username ---------- */
$('#copy-name').addEventListener('click', async () => {
  const status = $('#copy-status');
  try { await navigator.clipboard.writeText('norobb'); status.textContent = tr('Copied. Add norobb as a friend on Discord.', 'Kopiert. Füg norobb auf Discord als Freund hinzu.'); }
  catch { status.textContent = tr('Copy didn’t work here. My Discord is norobb.', 'Kopieren hat hier nicht geklappt. Mein Discord ist norobb.'); }
});

/* ---------- message form (FormSubmit, mails it to me) ---------- */
$('#note-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget, status = $('#note-status'), btn = $('button', form);
  const data = Object.fromEntries(new FormData(form));
  if (data._honey) return; // bots fill the hidden field
  btn.disabled = true; status.textContent = tr('Sending…', 'Wird gesendet …');
  const slow = setTimeout(() => { status.textContent = tr('Still sending. The mail service is slow right now, this can take a minute or two.', 'Wird noch gesendet. Der Maildienst ist gerade langsam, das kann ein, zwei Minuten dauern.'); }, 4000);
  try {
    // URLSearchParams + Accept needs no CORS preflight: one slow round trip to FormSubmit instead of two
    const r = await fetch(form.action, {
      method: 'POST',
      keepalive: true, // still goes out if the tab is closed while waiting
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({ ...data, _subject: 'New message from norobb.github.io', _template: 'table' }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || String(j.success) !== 'true') throw new Error(j.message);
    form.reset(); status.textContent = tr('Sent. Thanks, I’ll read it soon.', 'Gesendet. Danke, ich lese es bald.');
  } catch { status.textContent = tr('That didn’t go through. Try again, or add norobb on Discord.', 'Das ist nicht angekommen. Versuch es nochmal oder füg norobb auf Discord hinzu.'); }
  clearTimeout(slow);
  btn.disabled = false;
});

/* ---------- torn paper edges ---------- */
function tear(el, seed, depth = 12) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let i = 0; i <= 56; i++) pts.push(`${((i / 56) * 100).toFixed(2)}% ${(rnd() * depth).toFixed(1)}px`);
  el.style.clipPath = `polygon(${pts.join(',')}, 100% 100%, 0% 100%)`;
}
$$('[data-tear]').forEach((el, i) => tear(el, 7919 * (i + 3)));

/* ---------- easter egg hunt: toys.js and outify.js call egg(id); found ones stay in localStorage ---------- */
const EGGS = [ // in the order the tips point to them, easiest first; touch: the tip for phones, where it differs
  { id: 'flappy', name: 'Flappy', c: 'var(--color-accent)', tip: tr('The phone in Untis Neo has more on it than timetables. Knock a few times.', 'Auf dem Handy bei Untis Neo ist mehr als nur Stundenpläne. Klopf ein paarmal an.') },
  { id: 'freeweek', name: tr('the free week', 'die freie Woche'), c: 'var(--color-sugar)', tip: tr('Untis Neo lets you hide a subject in the made-up week. What if you hide all of them?', 'Untis Neo lässt dich in der erfundenen Woche Fächer ausblenden. Und wenn du alle ausblendest?') },
  { id: 'backwards', name: tr('the hidden track', 'den versteckten Track'), c: 'var(--color-accent-3)', tip: tr('Some records hide a message when they spin the wrong way round.', 'Manche Platten verstecken eine Botschaft, wenn sie falsch herum laufen.') },
  { id: 'kody', name: 'Kody Runner', c: 'var(--color-mint)', tip: tr('The toy box is a mess. A librarian would tidy it up.', 'Die Spielzeugkiste ist ein Chaos. Eine Bibliothekarin würde aufräumen.') },
  { id: 'dash', name: 'Dash', c: 'var(--color-accent-2)', tip: tr('The big name at the very bottom is ticklish.', 'Der große Name ganz unten ist kitzlig.') },
  { id: 'noah', name: tr('the wave', 'die Welle'), c: 'var(--color-sand)', tip: tr('Say my name. Typing counts, the hero is listening.', 'Sag meinen Namen. Tippen zählt, die große Begrüßung hört zu.'), touch: tr('Say my name. Tap it out, letter by letter, in the big hello at the top.', 'Sag meinen Namen. Tipp ihn Buchstabe für Buchstabe in der großen Begrüßung oben an.') },
  { id: 'konami', name: tr('the party', 'die Party'), c: 'var(--color-ink)', tip: tr('Gamers from 1986 know a code with a lot of arrows in it.', 'Gamer von 1986 kennen einen Code mit vielen Pfeilen.'), touch: tr('Gamers from 1986 know a code with a lot of arrows in it. Swipe the arrows, then tap twice for B and A.', 'Gamer von 1986 kennen einen Code mit vielen Pfeilen. Wisch die Pfeile, dann tipp zweimal für B und A.') },
  { id: 'umweg', name: tr('the really long way', 'den ganz großen Umweg'), c: '#FFCB1F', tip: tr('One egg is not on this page. Walk my GitHub profile to the very end and wait there for a moment.', 'Ein Ei liegt nicht auf dieser Seite. Lauf mein GitHub-Profil bis ganz ans Ende und warte dort einen Moment.') },
];
const found = (() => { try { return new Set(JSON.parse(localStorage.getItem('norobb-eggs')) || []); } catch { return new Set(); } })();
const EGG_SVG = '<svg viewBox="0 0 20 26" aria-hidden="true"><path d="M10 1C4.6 1 1 9.2 1 15.6 1 21.1 5 25 10 25s9-3.9 9-9.4C19 9.2 15.4 1 10 1Z"/><circle cx="6.5" cy="13" r="1.4"/><circle cx="12.5" cy="9" r="1.1"/><circle cx="13" cy="18" r="1.6"/></svg>';
const eggRow = () => EGGS.map((e) => `<span class="egg-dot" data-egg="${e.id}" style="--c:${e.c}">${EGG_SVG}</span>`).join('');
const touchOnly = matchMedia('(hover: none)').matches;
let skip = 0; // "another tip" steps past an egg somebody is stuck on
const nextTip = () => { const left = EGGS.filter((x) => !found.has(x.id)), e = left[skip % left.length]; return e && ((touchOnly && e.touch) || e.tip); };

const hunt = $('#hunt');
hunt.querySelector('.hunt__eggs').innerHTML = eggRow();
const chip = document.createElement('aside');
chip.className = 'eggchip';
chip.setAttribute('aria-label', tr('Easter eggs found', 'Gefundene Ostereier'));
chip.innerHTML = `<button type="button" class="eggchip__btn" aria-expanded="false"><span class="eggchip__eggs">${eggRow()}</span><span class="eggchip__n"></span></button>`
  + '<div class="eggchip__card" role="status"><p class="eggchip__title"></p><p class="eggchip__tip"></p></div>';
document.body.append(chip);
for (const box of [hunt, $('.eggchip__card', chip)]) {
  const more = Object.assign(document.createElement('button'), { type: 'button', className: 'egg-more', textContent: tr('Another tip', 'Anderer Tipp') });
  more.addEventListener('click', () => { clearTimeout(chipTimer); skip++; paintEggs(); });
  box.append(more);
}
const chipBtn = $('.eggchip__btn', chip);
let chipTimer = 0;
const openChip = (open) => { chip.classList.toggle('is-open', open); chipBtn.setAttribute('aria-expanded', String(open)); };
chipBtn.addEventListener('click', () => { clearTimeout(chipTimer); openChip(!chip.classList.contains('is-open')); });

function paintEggs(fresh) {
  const n = found.size, all = n === EGGS.length, tip = nextTip();
  $$('.egg-dot').forEach((d) => d.classList.toggle('is-found', found.has(d.dataset.egg)));
  $('#hunt-n').textContent = n;
  $('#hunt-total').textContent = EGGS.length;
  $('#hunt-tip').textContent = all ? tr('You found every one. You know this site better than I do.', 'Du hast alle gefunden. Du kennst die Seite besser als ich.') : `${n ? tr('Next tip', 'Nächster Tipp') : tr('Start here', 'Fang hier an')}: ${tip}`;
  $('.eggchip__n', chip).textContent = `${n}/${EGGS.length}`;
  $('.eggchip__title', chip).textContent = fresh
    ? tr(`You found ${EGGS.find((e) => e.id === fresh).name}. ${n} of ${EGGS.length}.`, `Du hast ${EGGS.find((e) => e.id === fresh).name} gefunden. ${n} von ${EGGS.length}.`)
    : tr(`${n} of ${EGGS.length} found`, `${n} von ${EGGS.length} gefunden`);
  $('.eggchip__tip', chip).textContent = all ? tr('That was all of them. Thanks for poking around.', 'Das waren alle. Danke fürs Stöbern.') : `${tr('Tip', 'Tipp')}: ${tip}`;
  chip.hidden = !n;
  $$('.egg-more').forEach((b) => { b.hidden = EGGS.length - n < 2; });
  if (fresh && !reduced) $$(`.egg-dot[data-egg="${fresh}"] svg`).forEach((s) => s.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.6) rotate(-14deg)', offset: 0.35 }, { transform: 'scale(1)' }],
    { duration: 700, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }));
}
function cheer(id) {
  paintEggs(id);
  clearTimeout(chipTimer);
  openChip(true);
  chipTimer = setTimeout(() => openChip(false), 8000);
}
function egg(id) {
  if (found.has(id)) return;
  found.add(id);
  skip = 0;
  try { localStorage.setItem('norobb-eggs', JSON.stringify([...found])); } catch { /* private mode: counts for this visit only */ }
  cheer(id);
}
// an egg found in another tab (the GitHub sign may open one) counts here too, and is not overwritten later
function syncEggs() {
  try { for (const id of JSON.parse(localStorage.getItem('norobb-eggs')) || []) found.add(id); } catch { return; }
  paintEggs();
}
addEventListener('storage', (e) => { if (e.key === 'norobb-eggs') syncEggs(); });
addEventListener('pageshow', (e) => { if (e.persisted) syncEggs(); });
paintEggs();
