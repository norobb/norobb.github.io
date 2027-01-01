/* Longcut: a small Manhattan map with draggable ends and a fingerpost, plus a zoom out to the Milky Way.
   main.js and github.js run first and provide $, $$, reduced, clamp, lerp, lenis, egg, cheer, ghReleases, ghVersion */
(() => {
const sec = $('#longcut');
const APP = '/longcut/'; // the app's own page, a GitHub Pages project on the same origin
const SIZE = 17e6; // bytes of core and New York data, only for the progress bar
const BLAZE = '#FFCB1F', INK = '#15181A', POST = '#59615B', GROUND = '#EDF0EA';
const KINDS = ['scenic', 'balanced', 'direct'];
const NAME = { scenic: tr('Scenic', 'Schönste'), balanced: tr('Balanced', 'Ausgewogen'), direct: tr('Direct', 'Direkt') };
const WHY = {
  sea: tr('by the sea', 'am Meer'), promenade: tr('of promenade', 'Promenade'), water: tr('by water', 'am Wasser'),
  forest: tr('under trees', 'unter Bäumen'), green: tr('through green', 'durchs Grüne'), historic: tr('of old streets', 'alte Gassen'),
  view: tr('with a view', 'mit Aussicht'), quiet: tr('away from traffic', 'abseits vom Verkehr'), shade: tr('in shade', 'im Schatten'), lit: tr('lit', 'beleuchtet'),
};
const ERRORS = {
  outside_region: tr('That point is outside this map.', 'Der Punkt liegt außerhalb dieser Karte.'),
  no_way_start: tr('There is no way near the start.', 'Beim Start ist kein Weg in der Nähe.'),
  no_way_end: tr('There is no way near the destination.', 'Beim Ziel ist kein Weg in der Nähe.'),
  no_route: tr('No allowed way connects these two.', 'Zwischen den beiden gibt es keinen erlaubten Weg.'),
  too_close: tr('You are already there.', 'Du bist schon da.'),
};
const num = (v, d = 0) => v.toLocaleString(LANG, { minimumFractionDigits: d, maximumFractionDigits: d });
const dist = (m) => (m < 950 ? `${num(Math.round(m / 10) * 10)} m` : `${num(m / 1000, 1)} km`);
const mins = (s) => `${num(Math.max(1, Math.round(s / 60)))} min`;

/* ---------- the button only promises an APK once a release has one ---------- */
ghReleases('longcut').then((list) => {
  const rel = list.find((r) => !r.prerelease && r.assets?.some((a) => a.name.endsWith('.apk')));
  if (!rel) return;
  const get = $('#lc-get');
  get.textContent = tr('Get the APK', 'APK holen');
  get.href = rel.html_url;
  $('#lc-src').hidden = false;
  if (rel.assets.some((a) => a.name.endsWith('.ipa'))) {
    const ios = $('#lc-ios');
    ios.href = rel.html_url;
    ios.hidden = false;
  }
  $('#lc-version').textContent = `${tr('Latest release', 'Neueste Version')} ${ghVersion(rel)} ·`;
}).catch(() => {});

/* ---------- map ---------- */
const box = $('#lc-map'), canvas = $('#lc-canvas'), ctx = canvas.getContext('2d');
const pins = { from: $('#lc-from'), to: $('#lc-to') };
const status = $('#lc-status'), bar = $('#lc-progress'), loadBtn = $('#lc-load'), facts = $('#lc-facts');
const plates = $$('.lc__plate', sec);
let map = null, base = null;            // bundled map geometry, the same as Path2D
let presets = null;                     // routes computed in advance
let size = [640, 480];                  // of the map, CSS px
let view = { x: 0, y: 0, k: 0.05 };     // centre in world units, px per unit
const st = { mode: 'foot', kind: 'scenic', from: null, to: null, home: null, routes: [], stale: false, drawn: 1 };
// world units: 1e-5 degrees of latitude from the south-west corner, y up; about 1.11 m
let cosLat = 1, extent = [0, 0];
const world = ([lat, lon]) => [(lon - map.box[1]) * 1e5 * cosLat, (lat - map.box[0]) * 1e5];
const geo = ([x, y]) => [clamp(y / 1e5 + map.box[0], map.box[0], map.box[2]), clamp(x / cosLat / 1e5 + map.box[1], map.box[1], map.box[3])];
const toScreen = ([x, y]) => [(x - view.x) * view.k + size[0] / 2, size[1] / 2 - (y - view.y) * view.k];
const toWorld = ([px, py]) => [(px - size[0] / 2) / view.k + view.x, (size[1] / 2 - py) / view.k + view.y];

function path(deltas, p, close) {
  let x = 0, y = 0;
  for (let i = 0; i < deltas.length; i += 2) {
    x += deltas[i]; y += deltas[i + 1];
    p[i ? 'lineTo' : 'moveTo'](x * cosLat, y);
  }
  if (close) p.closePath();
}
function build() {
  cosLat = Math.cos(((map.box[0] + map.box[2]) / 2) * Math.PI / 180);
  extent = [(map.box[3] - map.box[1]) * 1e5 * cosLat, (map.box[2] - map.box[0]) * 1e5];
  const area = (list) => list.map((rings) => { const p = new Path2D(); rings.forEach((r) => path(r, p, true)); return p; });
  const lines = (list) => { const p = new Path2D(); list.forEach((l) => path(l, p)); return p; };
  base = { water: area(map.map.water), park: area(map.map.park), major: lines(map.map.major), minor: lines(map.map.minor) };
}

// the view that shows both ends and every route, never past the edge of the data
function fit() {
  const pts = [st.from, st.to, ...st.routes.flatMap((r) => r.line)].map(world);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [w, h] = size;
  const cover = Math.max(w / extent[0], h / extent[1]);
  const k = Math.max(cover, Math.min((w - 90) / Math.max(x1 - x0, 1), (h - 110) / Math.max(y1 - y0, 1), w / 1400));
  const centre = (mid, half, max) => clamp(mid, half, Math.max(half, max - half));
  return { k, x: centre((x0 + x1) / 2, w / 2 / k, extent[0]), y: centre((y0 + y1) / 2 + 12 / k, h / 2 / k, extent[1]) };
}

const width = (beauty) => (beauty < 20 ? 0 : beauty < 45 ? (beauty - 20) / 10 : 2.5 + (clamp(beauty, 45, 80) - 45) * 4.5 / 35);
// one stroke per segment: thick where beautiful, thin where ordinary; `part` draws the line on
function strokeRoute(g, pts, segs, part, casing) {
  const last = Math.max(1, Math.round((pts.length - 1) * part));
  g.lineCap = g.lineJoin = 'round';
  for (const [colour, extra] of [[casing, 4], [BLAZE, 0]]) {
    g.strokeStyle = colour;
    segs.forEach((s, n) => {
      const end = Math.min(last, segs[n + 1]?.i ?? pts.length - 1);
      if (s.i >= end) return;
      g.lineWidth = 2.5 + width(s.beauty) * 0.9 + extra;
      g.beginPath();
      for (let i = s.i; i <= end; i++) g.lineTo(...pts[i]);
      g.stroke();
    });
  }
}

const paper = document.createElement('canvas'), ink = paper.getContext('2d');
let painted = '';
function paintPaper(w, h, r) {
  const key = [view.x, view.y, view.k, canvas.width, canvas.height].join();
  if (key === painted) return;
  painted = key;
  paper.width = canvas.width; paper.height = canvas.height;
  ink.setTransform(r, 0, 0, r, 0, 0);
  ink.fillStyle = GROUND;
  ink.fillRect(0, 0, w, h);
  ink.translate(w / 2, h / 2);
  ink.scale(view.k, -view.k);
  ink.translate(-view.x, -view.y);
  ink.fillStyle = '#B4CCD9';
  base.water.forEach((p) => ink.fill(p, 'evenodd'));
  ink.fillStyle = '#C9DCBD';
  base.park.forEach((p) => ink.fill(p, 'evenodd'));
  ink.lineCap = 'round';
  for (const [colour, width2, lines] of [['#FFFFFF', Math.max(1 / view.k, 9), base.minor], ['#D3D7CE', 34, base.major], ['#FFFFFF', 24, base.major]]) {
    ink.strokeStyle = colour;
    ink.lineWidth = width2;
    ink.stroke(lines);
  }
}
function draw() {
  if (!base) return;
  const [w, h] = size, r = canvas.width / w;
  paintPaper(w, h, r);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(paper, 0, 0);
  ctx.setTransform(r, 0, 0, r, 0, 0);
  if (st.stale) return;
  const main = pick(st.kind);
  for (const route of st.routes) {
    if (route === main) continue;
    ctx.strokeStyle = POST; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    route.line.forEach((p) => ctx.lineTo(...toScreen(world(p))));
    ctx.stroke();
  }
  if (main) strokeRoute(ctx, main.line.map((p) => toScreen(world(p))), main.segs, st.drawn, INK);
}
function placePins() {
  for (const end of ['from', 'to']) {
    const [x, y] = toScreen(world(st[end]));
    pins[end].style.transform = `translate(${x}px, ${y}px)`;
  }
}

/* view moves and the line drawing itself share one short animation; nothing runs when nothing changes */
let anim = 0;
function animate(target, redraw) {
  cancelAnimationFrame(anim);
  const from = { ...view }, start = performance.now();
  st.drawn = redraw && !reduced ? 0 : 1;
  const step = (now) => {
    const t = reduced ? 1 : clamp((now - start) / 650), e = 1 - (1 - t) ** 3;
    view = { x: lerp(from.x, target.x, e), y: lerp(from.y, target.y, e), k: lerp(from.k, target.k, e) };
    if (redraw) st.drawn = e;
    draw(); placePins();
    if (t < 1) anim = requestAnimationFrame(step);
  };
  step(start);
}

/* ---------- fingerpost ---------- */
// a missing kind is the same way as the next more scenic one (the core drops duplicates)
function pick(kind) {
  for (let i = KINDS.indexOf(kind); i >= 0; i--) {
    const r = st.routes.find((x) => x.kind === KINDS[i]);
    if (r) return r;
  }
  return st.routes[0];
}
function sign() {
  for (const plate of plates) {
    const { kind } = plate.dataset;
    const own = st.routes.find((r) => r.kind === kind), route = own ?? pick(kind);
    const why = route?.why.find((x) => WHY[x.k]);
    plate.setAttribute('aria-pressed', String(kind === st.kind));
    plate.disabled = st.stale || !route;
    $('strong', plate).textContent = st.stale || !route ? '…' : mins(route.dur_s);
    $('small', plate).textContent = st.stale || !route ? ''
      : !own ? tr(`same way as ${NAME[route.kind]}`, `derselbe Weg wie ${NAME[route.kind]}`)
      : why ? `${dist(route.len_m)}, ${dist(why.m)} ${WHY[why.k]}` : dist(route.len_m);
  }
  const route = st.stale ? null : pick(st.kind);
  const direct = pick('direct');
  const extra = route && Math.round(route.dur_s / 60) - Math.round(direct.dur_s / 60);
  facts.textContent = !route ? '' : `${NAME[st.kind]}: ${mins(route.dur_s)}, ${dist(route.len_m)}. ${route === direct ? tr('The shortest way there.', 'Der kürzeste Weg dorthin.')
    : extra > 0 ? tr(`${extra} min longer than direct.`, `${extra} min länger als direkt.`) : tr('No longer than direct.', 'Nicht länger als direkt.')}`;
}
function swing() {
  plates.forEach((p, i) => p.animate(reduced ? [{ opacity: 0 }, { opacity: 1 }] : [
    { transform: 'rotateY(-78deg)', opacity: 0 }, { transform: 'rotateY(9deg)', opacity: 1, offset: 0.6 },
    { transform: 'rotateY(-4deg)', offset: 0.82 }, { transform: 'rotateY(0)' },
  ], { duration: reduced ? 250 : 750, delay: reduced ? 0 : i * 110, easing: 'ease-out', fill: 'backwards' }));
}
let swung = false;
function show(routes, { refit = true, fanfare = false } = {}) {
  stopRace();
  st.routes = routes;
  st.stale = false;
  sign();
  if (fanfare && swung) swing();
  animate(refit ? fit() : view, fanfare);
}
function choose(kind) {
  stopRace();
  if (kind === st.kind) return;
  st.kind = kind;
  sign();
  animate(view, true);
}
plates.forEach((p) => p.addEventListener('click', () => choose(p.dataset.kind)));

/* ---------- the race: the map tips over like a pop-up card and all three ways set off together ---------- */
const over = $('#lc-over'), og = over.getContext('2d'), raceBtn = $('#lc-race');
let race = 0;
// real places and heights in metres; outline: [part of the height, half the width in metres]
const TOWERS = [
  ['Empire State', 40.7484, -73.9857, 443, [[0, 55], [0.16, 55], [0.16, 34], [0.72, 34], [0.72, 22], [0.84, 22], [0.86, 6], [1, 1]]],
  ['Chrysler', 40.7516, -73.9755, 319, [[0, 30], [0.25, 30], [0.25, 17], [0.72, 17], [0.82, 11], [0.9, 4], [1, 0]]],
  ['432 Park', 40.7616, -73.9718, 426, [[0, 14], [1, 14]]],
  ['Central Park Tower', 40.7664, -73.981, 472, [[0, 18], [0.6, 18], [0.6, 14], [1, 14]]],
  ['One WTC', 40.713, -74.0132, 541, [[0, 31], [0.77, 22], [0.77, 3], [1, 1]]],
  ['', 40.7489, -73.968, 154, [[0, 44], [1, 44]]], // UN headquarters
  ['', 40.7411, -73.9897, 87, [[0, 14], [1, 14]]], // Flatiron
];
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(9 * t));
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

function stopRace() {
  if (!race) return;
  cancelAnimationFrame(race);
  race = 0;
  box.classList.remove('is-race');
  canvas.style.transform = '';
  og.clearRect(0, 0, over.width, over.height);
  raceBtn.textContent = tr('Start a race', 'Wettrennen starten');
  sign();
}
function raceResult() {
  const direct = pick('direct'), scenic = pick('scenic'), why = scenic.why.find((x) => WHY[x.k]);
  if (scenic === direct) return tr('Only one way today, so everybody wins.', 'Heute gibt es nur einen Weg, also gewinnen alle.');
  const late = mins(scenic.dur_s - direct.dur_s);
  return tr(`Direct was there first. Scenic came ${late} later${why ? `, but got ${dist(why.m)} ${WHY[why.k]}` : ''}.`,
    `Direkt war zuerst da. Schönste kam ${late} später${why ? `, hatte dafür aber ${dist(why.m)} ${WHY[why.k]}` : ''}.`);
}
function startRace() {
  if (!map || st.stale || !st.routes.length) return;
  if (reduced) { facts.textContent = raceResult(); return; }
  cancelAnimationFrame(anim);
  view = fit(); st.drawn = 1; draw(); placePins();
  const [w, h] = size, r = canvas.width / w;
  box.classList.add('is-race');
  raceBtn.textContent = tr('Stop the race', 'Rennen abbrechen');
  facts.textContent = '';

  const runners = st.routes.map((route) => {
    const pts = route.line.map((p) => toScreen(world(p))), far = [0];
    for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { route, pts, far, i: 0, there: false };
  });
  const slowest = Math.max(...st.routes.map((x) => x.dur_s)), RUN = 11, IN = 1.8, OUT = IN + RUN + 1.6;
  const [sx, sy] = runners[0].pts[0];
  // a tree wherever the painted map is park green
  const px = ink.getImageData(0, 0, paper.width, paper.height).data, things = [];
  for (let y = 9; y < h; y += 17) for (let x = 9; x < w; x += 17) {
    const tx = clamp(x + Math.sin(x * 7 + y * 3) * 7, 0, w - 1), ty = clamp(y + Math.cos(x * 5 + y * 11) * 7, 0, h - 1);
    const at = (Math.round(ty * r) * paper.width + Math.round(tx * r)) * 4;
    if (px[at] === 201 && px[at + 1] === 220 && px[at + 2] === 189) things.push({ x: tx, y: ty, size: 11 + (x * y) % 6 });
  }
  for (const [label, lat, lon, tall, shape] of TOWERS) {
    const [x, y] = toScreen(world([lat, lon]));
    if (x > 0 && x < w && y > 0 && y < h) things.push({ x, y, label, tall, shape });
  }
  const m = view.k / 1.11; // px per metre: the towers are as tall as they really are
  const start = performance.now();

  function thing(t, s, up) {
    og.lineWidth = 1.5; og.strokeStyle = INK;
    if (!t.shape) {
      const a = t.size * s * up;
      og.fillStyle = POST; og.fillRect(-1, -a * 0.5, 2, a * 0.5);
      og.fillStyle = '#5E9A5B'; og.beginPath(); og.arc(0, -a * 0.85, a * 0.5, 0, 7); og.fill();
      og.fillStyle = '#86BD78'; og.beginPath(); og.arc(-a * 0.12, -a * 0.97, a * 0.28, 0, 7); og.fill();
      return;
    }
    const H = t.tall * m * s * up, side = (f) => t.shape.map(([part, half]) => [f * Math.max(half * m * s, part < 0.8 ? 2.5 : 0.5), -part * H]);
    og.beginPath();
    [...side(-1), ...side(1).reverse()].forEach((p) => og.lineTo(...p));
    og.closePath();
    og.fillStyle = '#F7F4EA'; og.fill(); og.stroke();
    og.save(); og.clip(); og.fillStyle = 'rgba(21, 24, 26, 0.16)'; og.fillRect(0, -H, 99, H); og.restore();
    if (t.label && up > 0.9) {
      og.font = '700 12px Chillax, system-ui, sans-serif'; og.textAlign = 'center'; og.lineJoin = 'round';
      og.strokeStyle = GROUND; og.lineWidth = 4; og.strokeText(t.label, 0, -H - 6);
      og.fillStyle = INK; og.fillText(t.label, 0, -H - 6);
    }
  }
  // the same blaze shapes as on the plates: diamond, two bars, one bar
  function runner({ route, there }, s, hop) {
    const mine = route === pick(st.kind);
    og.fillStyle = 'rgba(21, 24, 26, 0.25)'; og.beginPath(); og.ellipse(0, 0, 8 * s, 3 * s, 0, 0, 7); og.fill();
    og.translate(0, -hop); og.scale(s, s);
    og.fillStyle = INK; og.fillRect(-1.5, -20, 3, 20);
    og.fillStyle = mine || there ? BLAZE : '#FFF'; og.strokeStyle = INK; og.lineWidth = 2;
    og.beginPath(); og.roundRect(-12, -42, 24, 24, 5); og.fill(); og.stroke();
    og.translate(0, -30); og.fillStyle = INK;
    if (route.kind === 'scenic') { og.rotate(Math.PI / 4); og.fillRect(-5, -5, 10, 10); }
    else if (route.kind === 'balanced') { og.fillRect(-6, -7, 4, 14); og.fillRect(2, -7, 4, 14); }
    else og.fillRect(-2.5, -7, 5, 14);
  }

  race = requestAnimationFrame(function step(now) {
    const t = Math.max(0, now - start) / 1000;
    if (t > OUT + 0.9) { stopRace(); facts.textContent = raceResult(); return; }
    race = requestAnimationFrame(step);
    const tip = ease(t / 1.4) * (1 - ease((t - OUT) / 0.9));
    const transform = `perspective(${w * 1.7}px) translateY(${h * 0.07 * tip}px) rotateX(${54 * tip}deg) rotateZ(${lerp(-24, 22, ease(t / OUT)) * tip}deg)`;
    canvas.style.transform = transform;
    const plane = new DOMMatrix(transform);
    // where a point of the flat map is on screen now, and how near
    const project = (x, y) => { const p = plane.transformPoint(new DOMPoint(x - w / 2, y - h / 2)); return [w / 2 + p.x / p.w, h / 2 + p.y / p.w, 1 / p.w]; };

    const clock = clamp((t - IN) / RUN) * slowest, list = [];
    for (const x of things) {
      const up = spring((t - 0.5 - Math.hypot(x.x - sx, x.y - sy) / w) / 1.1) * (1 - ease((t - OUT) / 0.5));
      if (up > 0.02) { const [a, b, s] = project(x.x, x.y); list.push([b, a, () => thing(x, s, up)]); }
    }
    for (const x of runners) {
      const { pts, far, route } = x, part = clamp(clock / route.dur_s), d = part * far.at(-1);
      while (x.i < pts.length - 2 && far[x.i + 1] < d) x.i++;
      const u = clamp((d - far[x.i]) / (far[x.i + 1] - far[x.i] || 1));
      const [a, b, s] = project(lerp(pts[x.i][0], pts[x.i + 1][0], u), lerp(pts[x.i][1], pts[x.i + 1][1], u));
      if (part === 1 && !x.there) {
        x.there = true;
        plates.find((p) => p.dataset.kind === route.kind).animate([{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 500 });
      }
      // side by side, and in front of every tree and tower: the ways share many streets
      const line = (KINDS.indexOf(route.kind) - 1) * 27 * s;
      list.push([b + 1e4, a + line, () => runner(x, s * tip, part > 0 && part < 1 ? Math.abs(Math.sin(t * 9 + KINDS.indexOf(route.kind))) * 5 : 0)]);
    }
    og.setTransform(r, 0, 0, r, 0, 0);
    og.clearRect(0, 0, w, h);
    list.sort((a, b) => a[0] - b[0]);
    for (const [y, x, paint] of list) { og.save(); og.translate(x, y % 1e4); paint(); og.restore(); }
    og.globalAlpha = tip;
    og.fillStyle = INK; og.font = '800 30px Chillax, system-ui, sans-serif'; og.textAlign = 'left';
    og.fillText(mins(clock), 16, 38);
    og.globalAlpha = 1;
  });
}
raceBtn.addEventListener('click', () => (race ? stopRace() : startRace()));

/* ---------- router ---------- */
let worker = null, ready = false, failed = false, busy = false, again = false, request = 0, dragging = false, unreachable = false, complaint = false;
const atHome = () => ['from', 'to'].every((end) => st[end][0] === st.home[end][0] && st[end][1] === st.home[end][1]);

function say(text) { status.textContent = text; }
function startEngine() {
  if (worker || unreachable || !presets) return;
  worker = new Worker('longcut-worker.js', { type: 'module' });
  loadBtn.hidden = true;
  bar.hidden = false;
  say(tr('Loading the router, about 17 MB. After that your browser works the ways out itself.', 'Lädt den Router, etwa 17 MB. Danach rechnet dein Browser die Wege selbst.'));
  const fail = (why) => {
    failed = true; busy = false; bar.hidden = true;
    st.from = st.home.from; st.to = st.home.to;
    show(presets[st.mode]);
    say(tr(`The router did not load (${why}). The signs show ways computed in advance.`, `Der Router wurde nicht geladen (${why}). Die Schilder zeigen vorab berechnete Wege.`));
  };
  worker.onerror = (e) => fail(e.message || 'worker');
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') {
      const part = clamp(data.got / data.total);
      bar.value = part;
      bar.setAttribute('aria-valuetext', `${Math.round(part * 100)} %`);
      $('#lc-mb').textContent = `${num(data.got / 1e6)} MB`;
    } else if (data.type === 'fail') fail(data.message);
    else if (data.type === 'ready') {
      ready = true; bar.hidden = true; $('#lc-mb').textContent = '';
      say(tr('Router ready. Drag either end, or tap the map to move the destination.', 'Router bereit. Zieh ein Ende, oder tipp in die Karte, um das Ziel zu setzen.'));
      if (!atHome()) route();
    } else if (data.id === request) {
      busy = false;
      if (again) { again = false; route(); }
      if (data.type === 'routes') {
        if (complaint) say(tr('Router ready.', 'Router bereit.'));
        complaint = false;
        show(data.routes, { refit: !dragging, fanfare: !dragging });
      } else { complaint = true; st.routes = []; st.stale = true; sign(); draw(); say(ERRORS[data.code] ?? tr('The router could not work that out. Move a pin and try again.', 'Das konnte der Router nicht berechnen. Verschieb eine Nadel und versuch es noch mal.')); }
    }
  };
  worker.postMessage({ load: { base: APP, total: SIZE } });
}
loadBtn.addEventListener('click', startEngine);

function route() {
  // one question at a time, else dragging never gets an answer
  if (busy) { again = true; return; }
  busy = true;
  worker.postMessage({ id: ++request, req: { from: st.from, to: st.to, profile: st.mode } });
}
// ends or mode changed: precomputed for the default pins, the router for everything else
function update() {
  if (atHome()) {
    request++; busy = again = false;
    show(presets[st.mode], { refit: !dragging, fanfare: !dragging });
    return;
  }
  if (failed || unreachable) return;
  startEngine();
  if (ready) route();
  else { st.stale = true; sign(); draw(); placePins(); }
}

/* ---------- ends: drag, arrow keys, tap ---------- */
const here = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function move(end, at) {
  if (!map || failed || unreachable) return;
  stopRace();
  st[end] = at;
  cancelAnimationFrame(anim);
  st.drawn = 1;
  draw(); placePins();
  update();
}
for (const end of ['from', 'to']) {
  const pin = pins[end];
  let off = null;
  pin.addEventListener('pointerdown', (e) => {
    if (!map || failed || unreachable) return;
    e.preventDefault();
    pin.setPointerCapture(e.pointerId);
    pin.focus({ preventScroll: true });
    const [x, y] = toScreen(world(st[end])), [px, py] = here(e);
    off = [x - px, y - py];
    dragging = true;
    startEngine();
  });
  pin.addEventListener('pointermove', (e) => {
    if (!off) return;
    const [px, py] = here(e);
    move(end, geo(toWorld([clamp(px + off[0], 8, size[0] - 8), clamp(py + off[1], 24, size[1] - 8)])));
  });
  const up = () => {
    if (!off) return;
    off = null; dragging = false;
    if (!st.stale) animate(fit(), false);
  };
  pin.addEventListener('pointerup', up);
  pin.addEventListener('pointercancel', up);
  let wait = 0;
  pin.addEventListener('keydown', (e) => {
    const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d || !map) return;
    e.preventDefault();
    const [x, y] = world(st[end]), step = (e.shiftKey ? 250 : 50) / 1.11;
    dragging = true;
    move(end, geo([x + d[0] * step, y + d[1] * step]));
    clearTimeout(wait);
    wait = setTimeout(() => { dragging = false; if (!st.stale) animate(fit(), false); }, 500);
  });
}
canvas.addEventListener('click', (e) => (race ? stopRace() : move('to', geo(toWorld(here(e))))));
$('#lc-reset').addEventListener('click', () => {
  if (!map) return;
  st.from = st.home.from; st.to = st.home.to;
  update();
});
const modes = $$('[data-mode]', sec);
modes.forEach((b) => b.addEventListener('click', () => {
  st.mode = b.dataset.mode;
  modes.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (!map) return;
  if (failed || unreachable) show(presets[st.mode], { fanfare: true });
  else update();
}));

/* ---------- start when the section comes near ---------- */
async function start() {
  map = await (await fetch('data/longcut-map.json')).json();
  build();
  let data = map.example;
  try {
    const r = await fetch(`${APP}data/new-york/routes.json`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const all = await r.json();
    data = { from: all.from, to: all.to, sets: Object.fromEntries(Object.entries(all.sets).map(([mode, hours]) => [mode, hours[12]])) };
  } catch {
    unreachable = true;
  }
  presets = data.sets;
  st.home = { from: data.from.at, to: data.to.at };
  st.from = st.home.from; st.to = st.home.to;
  st.routes = presets[st.mode];
  pins.from.hidden = pins.to.hidden = false;
  resize();
  sign();
  view = fit(); draw(); placePins();
  if (unreachable) {
    loadBtn.hidden = true;
    say(tr('The router is not reachable from here. This is an example computed in advance.', 'Der Router ist von hier nicht erreichbar. Das ist ein vorab berechnetes Beispiel.'));
  }
  zoom.redraw();
}
function resize() {
  const { width: w, height: h } = box.getBoundingClientRect();
  if (!w || !h) return;
  const r = Math.min(devicePixelRatio, 2);
  size = [w, h];
  canvas.width = over.width = Math.round(w * r); canvas.height = over.height = Math.round(h * r);
}
new ResizeObserver(() => { stopRace(); resize(); if (presets) { view = fit(); draw(); placePins(); } }).observe(box);

let started = null;
const near = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  near.disconnect();
  started = start().catch(() => say(tr('The map did not load. The full page has it.', 'Die Karte wurde nicht geladen. Auf der ganzen Seite gibt es sie.')));
}, { rootMargin: '600px' });
near.observe(sec);

// well in view for a moment, and not on a metered or slow line: fetch the router by itself
let dwell = 0;
const seen = new IntersectionObserver(([e]) => {
  clearTimeout(dwell);
  if (e.intersectionRatio < 0.6) return;
  if (!swung) { swung = true; swing(); if (presets) animate(view, true); }
  const line = navigator.connection;
  // iOS and Firefox report no line at all: there only a touch on the map loads it
  if (!line || line.saveData || line.type === 'cellular' || /2g|3g/.test(line.effectiveType)) return;
  dwell = setTimeout(() => started?.then(startEngine), 2000);
}, { threshold: [0, 0.6] });
seen.observe(box);

/* ---------- the long way out: street, Earth, Moon, planets, Milky Way ---------- */
const zoom = (() => {
  const sky = $('#lc-sky'), g = sky.getContext('2d');
  const slider = $('#lc-zoom'), label = $('#lc-scale'), stops = $$('[data-stop]', sec);
  const E = [3.7, 7.5, 9.1, 13.1, 21.15, 22.75, 27.2]; // log10 of the metres across the view at each stop; the last two only on the trip
  const LY = 9.4607e15, AU = 1.496e11, EARTH = 6.371e6;
  const PLANETS = [['', 0.387, 2.1], ['', 0.723, 4.4], [tr('Earth', 'Erde'), 1, 0], ['Mars', 1.524, 1.2], ['Jupiter', 5.203, 3.6], ['Saturn', 9.537, 5.4], ['Uranus', 19.19, 0.8], [tr('Neptune', 'Neptun'), 30.07, 2.7]];
  let pos = 0, raf = 0, w = 640, h = 400, trip = null, warp = 0;

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 260 }, () => [rnd(), rnd(), rnd()]);
  const galaxy = document.createElement('canvas'); // painted once, then only scaled
  function paintGalaxy() {
    galaxy.width = galaxy.height = 1024;
    const c = galaxy.getContext('2d'), R = 500;
    c.translate(512, 512);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.3);
    glow.addColorStop(0, '#FFF3C4'); glow.addColorStop(1, 'rgba(255, 243, 196, 0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(0, 0, R * 0.3, 0, 7); c.fill();
    for (let i = 0; i < 9000; i++) {
      const t = Math.sqrt(rnd()), a = (i % 4) * (Math.PI / 2) + t * 4.2 + (rnd() - 0.5) * (0.9 - t * 0.4), r = t * R + (rnd() - 0.5) * 40;
      c.fillStyle = `rgba(226, 232, 255, ${0.25 + rnd() * 0.6})`;
      c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }
  const web = document.createElement('canvas'); // galaxies strung along threads; painted when the trip starts
  function paintWeb() {
    if (web.width === 2048) return;
    web.width = web.height = 2048;
    const c = web.getContext('2d');
    c.scale(2, 2);
    c.beginPath(); c.arc(512, 512, 500, 0, 7); c.clip();
    const knots = Array.from({ length: 420 }, () => [rnd() * 1024, rnd() * 1024]);
    for (const [x, y] of knots) {
      const near = [...knots].sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)).slice(1, 4);
      for (const [nx, ny] of near) for (let i = 0; i < 45; i++) {
        const t = rnd(), wide = 3 + 26 * Math.abs(t - 0.5) ** 2 * 4;
        c.fillStyle = `rgba(${rnd() < 0.2 ? '255, 214, 110' : '200, 212, 255'}, ${0.4 + rnd() * 0.6})`;
        c.fillRect(lerp(x, nx, t) + (rnd() - 0.5) * wide, lerp(y, ny, t) + (rnd() - 0.5) * wide, 0.8 + rnd() * 1.2, 0.8 + rnd() * 1.2);
      }
    }
  }
  const metres = (p) => { const i = Math.min(E.length - 2, Math.floor(p)); return 10 ** lerp(E[i], E[i + 1], p - i); };
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const nice = (m) => {
    const [v, unit] = m >= 0.1 * LY ? [m / LY, tr('light years', 'Lichtjahre')] : [m / 1000, 'km'];
    return `${v.toLocaleString(LANG, { notation: v >= 1e6 ? 'compact' : 'standard', compactDisplay: 'long', maximumSignificantDigits: 2 })} ${unit}`;
  };

  function disc(x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function ring(x, y, r, colour) { g.strokeStyle = colour; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  function name(text, x, y) {
    g.fillStyle = '#F1F3EE'; g.font = '600 15px Chillax, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(text, clamp(x, 40, w - 40), clamp(y, 18, h - 8));
  }
  // orthographic view straight down on New York
  function earth(cx, cy, R) {
    disc(cx, cy, R, '#24618F');
    const lat0 = 40.74 * Math.PI / 180, lon0 = -73.98 * Math.PI / 180;
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    g.fillStyle = '#7FA37A';
    g.beginPath();
    for (const d of map.earth) {
      let x = 0, y = 0;
      for (let i = 0; i < d.length; i += 2) {
        x += d[i]; y += d[i + 1];
        const lat = y / 10 * Math.PI / 180, dl = x / 10 * Math.PI / 180 - lon0;
        let px = Math.cos(lat) * Math.sin(dl), py = Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(dl);
        // points on the far side are pushed to the rim
        if (Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(dl) < 0) { const n = Math.hypot(px, py) || 1; px /= n; py /= n; }
        g[i ? 'lineTo' : 'moveTo'](cx + px * R, cy - py * R);
      }
      g.closePath();
    }
    g.fill('evenodd');
    g.restore();
  }

  function render() {
    raf = 0;
    const m = metres(pos), e = Math.log10(m), ppm = Math.min(w, h * 1.3) / m, cx = w / 2, cy = h / 2;
    g.setTransform(sky.width / w, 0, 0, sky.width / w, 0, 0);
    g.fillStyle = '#0D1110';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = smooth(e, 7.2, 9);
    for (const [x, y, s] of stars) disc(x * w, y * h, 0.4 + s, '#C9CFC6');
    g.globalAlpha = 1;

    // where the camera looks, in metres from New York: first the Sun, then the middle of the galaxy
    const toSun = smooth(e, 11, 12.4), toCore = smooth(e, 19, 20.8);
    const sun = [-AU, 0], core = [sun[0] + 2.6e4 * LY * 0.8, sun[1] - 2.6e4 * LY * 0.6];
    const camX = lerp(lerp(0, sun[0], toSun), core[0], toCore), camY = lerp(lerp(0, sun[1], toSun), core[1], toCore);
    const at = (x, y) => [cx + (x - camX) * ppm, cy + (y - camY) * ppm];

    if (e > 18) {
      const [gx, gy] = at(...core), R = 5e4 * LY * ppm;
      g.globalAlpha = smooth(e, 18.3, 19.8);
      g.drawImage(galaxy, gx - R * 1.024, gy - R * 1.024, R * 2.048, R * 2.048);
      g.globalAlpha = 1;
      const [x, y] = at(...sun);
      if (e > 21.5) {
        const far = 2.5e6 * LY * ppm, ax = gx + far * 0.8, ay = gy - far * 0.6, size = Math.max(R * 2.2, 44); // drawn larger than true, or nobody would see it
        g.save(); g.globalAlpha = smooth(e, 21.5, 22.2) * (1 - smooth(e, 23.3, 23.9)); g.translate(ax, ay); g.rotate(-0.6); g.scale(1, 0.4);
        for (const part of [0.6, 0.4, 0.2]) disc(0, 0, size * part, 'rgba(255, 243, 196, 0.3)');
        g.drawImage(galaxy, -size, -size, size * 2, size * 2); g.restore();
        if (e > 22.3 && e < 23.6) name('Andromeda', ax, ay + size * 0.7 + 20);
        const edge = 46.5e9 * LY * ppm;
        g.globalAlpha = smooth(e, 24.8, 26.2);
        if (g.globalAlpha) { g.drawImage(web, x - edge * 1.024, y - edge * 1.024, edge * 2.048, edge * 2.048); ring(x, y, edge, BLAZE); }
        g.globalAlpha = 1;
      }
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = BLAZE; g.fillRect(-5, -5, 10, 10); g.restore();
      name(tr('You are here', 'Du bist hier'), x, y - 14);
      if (e > 20.6 && e < 22) name(tr('Milky Way', 'Milchstraße'), gx, gy + R + 24);
    } else if (e > 13.9) name(tr('A lot of nothing', 'Sehr viel Nichts'), cx, cy + h * 0.3);

    if (e > 10 && e < 15) {
      const [sx, sy] = at(...sun);
      g.globalAlpha = 1 - smooth(e, 13.6, 15);
      for (const [label2, a, angle] of PLANETS) {
        const R = a * AU * ppm, px = sx + Math.cos(angle) * R, py = sy + Math.sin(angle) * R;
        if (R < 6 || R > w * 40) continue;
        ring(sx, sy, R, 'rgba(241, 243, 238, 0.25)');
        disc(px, py, angle ? 3 : 4, angle ? '#C9CFC6' : '#5BA3D9');
        if (label2 && R > 30 && (angle || e > 11.5)) name(label2, px, py - 9);
      }
      disc(sx, sy, Math.max(6, 6.96e8 * ppm), BLAZE);
      name(tr('Sun', 'Sonne'), sx, sy + 22);
      g.globalAlpha = 1;
    }

    const [ex, ey] = at(0, 0), R = EARTH * ppm;
    if (e < 6.6) { g.fillStyle = GROUND; g.fillRect(0, 0, w, h); }
    if (e > 5.8 && e < 11 && map) {
      g.globalAlpha = smooth(e, 5.8, 6.6);
      earth(ex, ey, Math.max(R, 3));
      g.globalAlpha = 1;
    }
    if (e > 8 && e < 11) {
      const D = 3.844e8 * ppm;
      ring(ex, ey, D, 'rgba(241, 243, 238, 0.3)');
      disc(ex + D * 0.8, ey - D * 0.6, Math.max(3, 1.737e6 * ppm), '#C9CFC6');
      if (D > 30) { name(tr('Moon', 'Mond'), ex + D * 0.8, ey - D * 0.6 - 10); name(tr('Earth', 'Erde'), ex, ey + Math.max(R, 3) + 18); }
    }

    // the street you were just on, with the chosen way
    const patch = map && extent[0] * 1.11 * ppm; // width of the bundled map on screen
    if (patch > 4) {
      const k = 1.11 * ppm;
      // keep the picture filled: never look past the edge of the map while it is bigger than the picture
      const mid = [view.x, view.y].map((v, i) => { const half = (i ? h : w) / 2 / k; return half * 2 < extent[i] ? clamp(v, half, extent[i] - half) : v; });
      g.save();
      g.translate(ex, ey); g.scale(k, -k); g.translate(-mid[0], -mid[1]);
      g.fillStyle = '#B4CCD9'; base.water.forEach((p) => g.fill(p, 'evenodd'));
      g.fillStyle = '#C9DCBD'; base.park.forEach((p) => g.fill(p, 'evenodd'));
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 24; g.stroke(base.major);
      if (e < 4.4) { g.lineWidth = 9; g.stroke(base.minor); }
      g.restore();
      const main = !st.stale && pick(st.kind);
      if (main && patch > 60) strokeRoute(g, main.line.map((p) => { const [x, y] = world(p); return [ex + (x - mid[0]) * k, ey - (y - mid[1]) * k]; }), main.segs, 1, INK);
    }
    if (e > 4.4 && e < 8) {
      g.save(); g.translate(ex, ey); g.rotate(Math.PI / 4); g.fillStyle = BLAZE; g.strokeStyle = INK; g.lineWidth = 1.5; g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10); g.restore();
      g.fillStyle = INK; g.font = '700 15px Chillax, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('New York', ex, ey - 14);
    }

    if (warp) {
      g.strokeStyle = '#FFF3C4'; g.lineWidth = 2; g.lineCap = 'round';
      const reach = Math.hypot(w, h) / 2;
      for (const [a, b, s] of stars) {
        const from = ((b + 40 - pos * (2 + s)) % 1) * reach, long = warp * (30 + from * 0.5), cos = Math.cos(a * 6.283), sin = Math.sin(a * 6.283);
        g.globalAlpha = warp * Math.min(1, from / 120);
        g.beginPath(); g.moveTo(cx + cos * from, cy + sin * from); g.lineTo(cx + cos * (from + long), cy + sin * (from + long)); g.stroke();
      }
      g.globalAlpha = 1;
    }

    const text = tr(`This view is ${nice(m)} across.`, `Diese Ansicht ist ${nice(m)} breit.`);
    label.textContent = text;
    slider.value = Math.round(pos * 100);
    slider.setAttribute('aria-valuetext', `${stops[Math.min(4, Math.round(pos))].textContent}. ${text}`);
    stops.forEach((b, i) => b.setAttribute('aria-pressed', String(Math.abs(pos - i) < 0.01)));
  }
  const redraw = () => { raf ||= requestAnimationFrame(render); };
  let flight = 0;
  function set(p) { if (trip) return; cancelAnimationFrame(flight); pos = clamp(p, 0, 4); redraw(); }
  function fly(to) {
    cancelAnimationFrame(flight);
    if (reduced) return set(to);
    const from = pos, start = performance.now(), ms = 500 + Math.abs(to - from) * 600;
    flight = requestAnimationFrame(function step(now) {
      const t = clamp((now - start) / ms);
      pos = lerp(from, to, t * t * (3 - 2 * t)); redraw();
      if (t < 1) flight = requestAnimationFrame(step);
    });
  }
  slider.addEventListener('input', () => set(slider.value / 100));
  stops.forEach((b) => b.addEventListener('click', () => fly(Number(b.dataset.stop))));

  // pinch with two fingers; one finger still scrolls the page (touch-action: pan-y)
  const touches = new Map();
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  sky.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); });
  sky.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    const before = touches.size === 2 && spread();
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (before) set(pos - Math.log2(spread() / before) * 0.7);
  });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) sky.addEventListener(end, (e) => touches.delete(e.pointerId));
  // the wheel scrolls the page unless the picture was clicked into (or a trackpad pinches), and again at both ends
  sky.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && document.activeElement !== sky) return;
    const next = clamp(pos + e.deltaY * (e.ctrlKey ? 0.01 : 0.0015), 0, 4);
    if (next === pos && !e.ctrlKey) return;
    e.preventDefault(); e.stopPropagation(); // stops Lenis as well
    set(next);
  }, { passive: false });
  sky.addEventListener('keydown', (e) => {
    const d = { '+': -0.25, '=': -0.25, ArrowUp: -0.25, '-': 0.25, ArrowDown: 0.25 }[e.key];
    if (e.key === 'Escape') sky.blur();
    if (!d) return;
    e.preventDefault();
    set(pos + d);
  });
  new ResizeObserver(() => {
    const r = sky.getBoundingClientRect();
    if (!r.width) return;
    w = r.width; h = r.height;
    sky.width = Math.round(w * Math.min(devicePixelRatio, 2)); sky.height = Math.round(h * Math.min(devicePixelRatio, 2));
    redraw();
  }).observe(sky);
  paintGalaxy();
  // street level shows the way picked above, so repaint when it comes into view
  new IntersectionObserver(([e]) => { if (e.isIntersecting) redraw(); }).observe(sky);

  /* the trip: the same picture in a full-screen dialog, out to the edge of the universe and home again */
  const LEGS = [ // stop, seconds to get there, seconds to stay, caption
    [0, 0, 2.6, tr('Just round the corner, you said.', 'Nur kurz um die Ecke, hast du gesagt.')],
    [1, 3, 1.2, tr('Last bakery for a while.', 'Das war für länger der letzte Bäcker.')],
    [2, 2, 1.6, tr('Left at the Moon.', 'Am Mond links abbiegen.')],
    [3, 3, 1.6, tr('Straight on past Neptune. No speed limit.', 'Hinter Neptun immer geradeaus. Kein Tempolimit.')],
    [4, 5, 1.6, tr('The Milky Way. The signs stop here.', 'Die Milchstraße. Ab hier ist nichts mehr ausgeschildert.')],
    [5, 3, 1.8, tr('Andromeda. We wave at the neighbours.', 'Andromeda. Wir winken den Nachbarn.')],
    [6, 5, 3.2, tr('The edge of everything we can see. Please make a U-turn.', 'Der Rand von allem, was wir sehen können. Bitte wenden.')],
    [0, 4.5, 1, tr('Recalculating…', 'Route wird neu berechnet…')],
  ];
  const plate = (kind, title, big, small) => `<div class="lc__plate"${kind === 'scenic' ? ' aria-pressed="true"' : ''}><span class="lc__face"><b><i class="lc__blaze lc__blaze--${kind}" aria-hidden="true"></i>${title}</b><strong>${big}</strong><small>${small}</small></span></div>`;
  function travel() {
    const home = sky.parentElement, dialog = document.createElement('dialog');
    dialog.className = 'lc__trip';
    dialog.setAttribute('aria-label', tr('The really long way', 'Der ganz große Umweg'));
    dialog.innerHTML = `<p class="lc__say" aria-live="polite"></p><p class="lc__hint">${tr('Hold to walk faster', 'Gedrückt halten: schneller laufen')}</p>
      <button type="button" class="egg__x" aria-label="${tr('Close', 'Schließen')}">×</button>
      <div class="lc__end" hidden><div class="lc__post">
        ${plate('scenic', NAME.scenic, tr('93 billion light years', '93 Milliarden Lichtjahre'), tr('on foot about 20 quintillion years, without breaks', 'zu Fuß etwa 20 Trillionen Jahre, ohne Pausen'))}
        ${plate('balanced', NAME.balanced, num(768800) + ' km', tr('to the Moon and back', 'zum Mond und zurück'))}
        ${plate('direct', NAME.direct, '0 m', tr('you were already there', 'du warst schon da'))}
      </div><div class="actions"><button type="button" class="btn btn--ink" data-end="again">${tr('Walk it again', 'Noch mal laufen')}</button><button type="button" class="btn btn--ink" data-end="close">${tr('Back to the page', 'Zurück zur Seite')}</button></div></div>`;
    sec.append(dialog);
    cancelAnimationFrame(flight);
    paintWeb();
    dialog.prepend(sky, label);
    const caption = $('.lc__say', dialog), end = $('.lc__end', dialog), hint = $('.lc__hint', dialog);
    let held = false, leg = 0, t = 0, from = 0, last = 0;
    const begin = () => {
      leg = t = from = pos = last = 0;
      end.hidden = true; hint.hidden = false;
      caption.textContent = LEGS[0][3];
      sky.focus({ preventScroll: true });
      trip = requestAnimationFrame(step);
    };
    function step(now) {
      t += last ? Math.min(0.1, (now - last) / 1000) * (held ? 3 : 1) : 0;
      last = now;
      const [to, go, stay] = LEGS[leg], u = go && !reduced ? clamp(t / go) : 1, back = to < from;
      pos = lerp(from, to, u * u * (3 - 2 * u));
      warp = back && u < 1 ? Math.sin(u * Math.PI) : 0;
      render();
      if (t >= go + stay) {
        from = to; t = 0; leg++;
        if (leg === LEGS.length) {
          caption.textContent = ''; hint.hidden = true; end.hidden = false;
          $('button', end).focus({ preventScroll: true });
          return;
        }
        caption.textContent = LEGS[leg][3];
      }
      trip = requestAnimationFrame(step);
    }
    sky.style.touchAction = 'none';
    const hold = (e) => { held = e.type === 'pointerdown'; };
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) dialog.addEventListener(type, hold);
    const space = (e) => { if (e.key === ' ' && e.target === sky) { e.preventDefault(); held = e.type === 'keydown'; } };
    dialog.addEventListener('keydown', space);
    dialog.addEventListener('keyup', space);
    $('.egg__x', dialog).addEventListener('click', () => dialog.close());
    $('[data-end="close"]', dialog).addEventListener('click', () => dialog.close());
    $('[data-end="again"]', dialog).addEventListener('click', begin);
    dialog.addEventListener('close', () => {
      cancelAnimationFrame(trip);
      trip = null; warp = 0;
      sky.style.touchAction = '';
      home.append(sky, label);
      dialog.remove();
      lenis?.start();
      set(0);
      cheer('umweg'); // already counted on arrival; announced now, so the counter is not hidden behind the dialog
    });
    lenis?.stop();
    dialog.showModal();
    begin();
  }
  return { redraw, travel };
})();

/* ---------- easter egg: the sign at the end of the GitHub profile leads here, and on to the edge of the universe ---------- */
const link = new URL(location.href);
if (link.searchParams.get('egg') === 'umweg') {
  link.searchParams.delete('egg');
  history.replaceState(history.state, '', link);
  egg('umweg'); // following the sign is the find, whether or not the trip is watched to the end
  const sky = $('.lc__sky', sec);
  sky.scrollIntoView({ block: 'center' });
  const arrive = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    arrive.disconnect();
    setTimeout(() => (started ?? Promise.resolve()).then(zoom.travel), 900);
  }, { threshold: 0.5 });
  arrive.observe(sky);
}
})();
