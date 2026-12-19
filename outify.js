/* Outify turntable: features are tracks, the lyrics explain them. main.js runs first and provides $, $$, reduced */
(() => {
const TRACKS = [
  { side: 'A', title: 'Two engines', bpm: 92, root: 57, prog: 'minor', lines: ['librespot, written in Rust, streams the music', 'When Spotify won’t hand it the keys', 'Soloist, Spotify’s own player, takes over', 'Up to lossless, right on your phone'] },
  { side: 'A', title: 'Offline, finally', bpm: 118, root: 60, prog: 'major', four: true, lines: ['Download playlists, albums and liked songs', 'AAC, or FLAC up to 24 bit', 'It all happens in the background', 'while your own music keeps playing'] },
  { side: 'A', title: 'Never stops', bpm: 104, root: 62, prog: 'minor', arp: true, lines: ['After one song, an album or a playlist', 'Autoplay finds similar music', 'Smart shuffle spreads out the same artist', 'and saves what you just heard for later'] },
  { side: 'A', title: 'Jam session', bpm: 124, root: 55, prog: 'major', four: true, arp: true, lines: ['Start a Jam, invite your friends', 'Guests see the host’s queue', 'Radio, queue and synced lyrics', 'like the ones you are reading right now'] },
  { side: 'B', title: 'Drive', bpm: 110, root: 52, prog: 'minor', four: true, arp: true, lines: ['Android Auto, right on the dashboard', 'Home, recently played and liked songs', 'Playlists, albums, artists and search', 'and your eyes stay on the road'] },
  { side: 'B', title: 'Hey Google', bpm: 96, root: 53, prog: 'major', lines: ['“Play something on Outify”', 'Gemini and Google Assistant listen', 'A widget on your home screen', 'and shortcuts on the app icon'] },
  { side: 'B', title: 'Knows your taste', bpm: 100, root: 59, prog: 'minor', arp: true, lines: ['Search ranked by what you play', 'The version you would pick comes first', '“New for you” on the home screen', 'and other people’s profiles too'] },
  { side: 'B', title: 'Your recap', bpm: 86, root: 60, prog: 'major', lines: ['Minutes, plays and top artists', 'Your top songs and podcasts', 'for the year or the last 30 days', 'Thanks for listening ♪'] },
];
const PROGS = { // chords as semitones from the root, lowest note first
  minor: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
  major: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
};
const BEATS = 32, LINE = 8; // 8 bars of 4/4, one lyric line every 2 bars
const dur = (t) => (BEATS * 60) / t.bpm;
const OMEGA = 200; // 33⅓ rpm in degrees per second
const VOL = 0.5;

const sec = $('#outify'), rec = $('#ofy-record'), disc = $('.record__disc', rec), arm = $('#ofy-arm');
const now = $('#ofy-now'), linesEl = $('#ofy-lines'), side = $('#ofy-side');
const playBtn = $('#ofy-play'), speedBtn = $('#ofy-speed'), soundBtn = $('#ofy-sound');
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lrc = (s) => `[${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}]`;

/* ---------- tracklist ---------- */
const trackBtns = TRACKS.map((t, i) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'trk';
  b.innerHTML = '<span class="trk__n"></span><span class="trk__t"></span><span class="trk__d"></span><span class="trk__eq" aria-hidden="true"><i></i><i></i><i></i></span>';
  b.querySelector('.trk__n').textContent = `${t.side}${(i % 4) + 1}`;
  b.querySelector('.trk__t').textContent = t.title;
  b.querySelector('.trk__d').textContent = fmt(dur(t));
  b.addEventListener('click', () => (st.i === i && st.on ? lift() : drop(i)));
  li.append(b);
  $(t.side === 'A' ? '#ofy-tracks-a' : '#ofy-tracks-b').append(li);
  return b;
});

/* ---------- synth: each track is rendered once into a buffer, so scratching can bend its speed ---------- */
const SR = 44100, buffers = [];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
async function render(t) {
  const beat = 60 / t.bpm, len = dur(t);
  const ac = new OfflineAudioContext(1, Math.ceil(len * SR), SR);
  const out = ac.createDynamicsCompressor();
  out.connect(ac.destination);
  const noise = ac.createBuffer(1, SR, SR);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (at, len, vol, atk = 0.005) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(out);
    return g;
  };
  const tone = (type, f, at, len, vol, cut, atk) => {
    const o = ac.createOscillator(), fl = ac.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.frequency.value = cut;
    o.connect(fl).connect(env(at, len, vol, atk));
    o.start(at); o.stop(at + len + 0.05);
  };
  const hit = (at, len, vol, type, f) => {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter();
    s.buffer = noise; fl.type = type; fl.frequency.value = f;
    s.connect(fl).connect(env(at, len, vol, 0.001));
    s.start(at, Math.random() * 0.5); s.stop(at + len + 0.05);
  };
  const kick = (at) => {
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(150, at);
    o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    o.connect(env(at, 0.35, 0.9, 0.002));
    o.start(at); o.stop(at + 0.4);
  };
  const prog = PROGS[t.prog];
  for (let b = 0; b < BEATS; b++) {
    const at = b * beat, chord = prog[Math.floor(b / LINE)], swing = t.four ? 0.5 : 0.58;
    if (t.four || b % 2 === 0) kick(at);
    if (b % 2 === 1) hit(at, 0.18, 0.3, 'bandpass', 1800);
    hit(at, 0.04, 0.1, 'highpass', 7000);
    hit(at + beat * swing, t.four ? 0.12 : 0.04, t.four ? 0.12 : 0.06, 'highpass', 8000);
    tone('triangle', hz(t.root - 24 + chord[0]), at + (t.four ? beat / 2 : 0), beat * 0.45, 0.4, 700);
    if (b % LINE === 0) chord.forEach((n) => tone('triangle', hz(t.root + n), at, beat * LINE, 0.08, 1800, 0.4));
    if (t.arp) for (let k = 0; k < 4; k++) tone('square', hz(t.root + 12 + chord[(b * 4 + k) % 3]), at + (k * beat) / 4, beat / 5, 0.035, 2600);
  }
  for (let k = 0; k < len * 12; k++) hit(Math.random() * len, 0.003, Math.random() * 0.12, 'highpass', 2500); // vinyl crackle
  return ac.startRendering();
}
const load = (i) => (buffers[i] ??= render(TRACKS[i]));

let ctx = null, master = null, src = null, srcHead = 0;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.OfflineAudioContext) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  ctx.resume();
  return ctx;
}
function startSource(buf) {
  stopSource();
  src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = Math.max(st.rate, 0.06);
  src.connect(master);
  src.start(0, Math.min(st.head, buf.duration - 0.01));
  srcHead = st.head;
}
function stopSource() {
  if (!src) return;
  try { src.stop(); } catch { /* never started */ }
  src.disconnect();
  src = null;
}

/* ---------- deck state ---------- */
const st = { i: -1, on: false, head: 0, rate: 0, angle: 0, arm: 0, speed: 1, sound: true, line: -2, drag: null };

async function drop(i, head = 0) {
  if (st.i !== i) { stopSource(); st.i = i; st.line = -2; showLyrics(); }
  st.head = head;
  st.on = true;
  ui();
  if (!audio()) return;
  const buf = await load(i);
  if (st.i === i && st.on) startSource(buf);
}
function lift() {
  st.on = false;
  stopSource();
  ui();
}
function ui() {
  const t = TRACKS[st.i];
  trackBtns.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === st.i && st.on)); b.classList.toggle('is-cued', k === st.i); });
  sec.classList.toggle('is-playing', st.on);
  side.textContent = `Side ${t ? t.side : 'A'}`;
  now.textContent = st.on ? `Now playing ${t.side}${(st.i % 4) + 1}, ${t.title}` : t ? `Needle up on ${t.title}.` : 'Needle up. Pick a track.';
  playBtn.textContent = st.on ? 'Lift the needle' : 'Drop the needle';
}
function showLyrics() {
  const t = TRACKS[st.i], step = dur(t) / t.lines.length;
  linesEl.replaceChildren(...t.lines.map((l, k) => {
    const li = document.createElement('li'), s = document.createElement('span');
    s.className = 'lyrics__t'; s.textContent = lrc(k * step);
    li.append(s, l);
    return li;
  }));
}

playBtn.addEventListener('click', () => (st.on ? lift() : drop(Math.max(st.i, 0), st.head)));
speedBtn.addEventListener('click', () => {
  st.speed = st.speed === 1 ? 1.35 : 1;
  speedBtn.setAttribute('aria-pressed', String(st.speed !== 1));
});
soundBtn.addEventListener('click', () => {
  st.sound = !st.sound;
  soundBtn.setAttribute('aria-pressed', String(st.sound));
  soundBtn.textContent = st.sound ? 'Sound on' : 'Sound off';
});

/* ---------- scratching: the record follows your finger, its speed is the playback rate ---------- */
const angleAt = (e) => {
  const r = rec.getBoundingClientRect();
  return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
};
rec.addEventListener('pointerdown', (e) => {
  rec.setPointerCapture(e.pointerId);
  st.drag = { a: angleAt(e), acc: 0, moved: 0 };
  audio();
});
rec.addEventListener('pointermove', (e) => {
  if (!st.drag) return;
  const a = angleAt(e);
  const d = ((a - st.drag.a + 540) % 360) - 180;
  st.drag.a = a; st.drag.acc += d; st.drag.moved += Math.abs(d);
  st.angle += d;
});
const release = () => {
  if (!st.drag) return;
  if (st.drag.moved < 4) st.on ? lift() : drop(Math.max(st.i, 0), st.head); // a tap, not a scratch
  st.drag = null;
};
rec.addEventListener('pointerup', release);
rec.addEventListener('pointercancel', release);

/* ---------- frame ---------- */
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
let lineEls = [];
function frame(dt) {
  if (st.drag) {
    st.rate += ((st.drag.acc / Math.max(dt, 1e-3)) / OMEGA - st.rate) * 0.5;
    st.drag.acc = 0;
  } else {
    const target = st.on ? st.speed : 0;
    st.rate += (target - st.rate) * ease(dt, target > st.rate ? 0.45 : 1.1); // motor spins up fast, coasts down slow
    st.angle += st.rate * OMEGA * dt;
  }
  if (!reduced) disc.style.rotate = `${(st.angle % 360).toFixed(1)}deg`;

  const t = TRACKS[st.i];
  if (st.on && t) {
    st.head = Math.max(0, st.head + st.rate * dt);
    if (st.head >= dur(t)) { st.i + 1 < TRACKS.length ? drop(st.i + 1) : (lift(), (st.head = 0)); return; }
  }
  const target = st.on && t ? 23 + 15 * (st.head / dur(t)) : 0;
  st.arm += (target - st.arm) * (reduced ? 1 : ease(dt, 0.25));
  arm.style.rotate = `${st.arm.toFixed(2)}deg`;

  if (src && ctx) {
    const r = Math.min(Math.max(st.rate, 0.06), 4);
    src.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.02);
    srcHead += r * dt;
    if (Math.abs(srcHead - st.head) > 0.25) load(st.i).then(startSource); // after a backwards scratch, pick up where the needle is
  }
  if (master) master.gain.setTargetAtTime(st.sound && st.on && st.rate > 0.1 ? VOL : 0, ctx.currentTime, 0.03);

  if (t) {
    const step = dur(t) / t.lines.length, k = Math.min(t.lines.length - 1, Math.floor(st.head / step));
    if (k !== st.line) {
      st.line = k;
      lineEls = [...linesEl.children];
      lineEls.forEach((l, j) => { l.classList.toggle('is-now', j === k); l.classList.toggle('is-past', j < k); });
    }
    lineEls[k]?.style.setProperty('--p', `${(((st.head % step) / step) * 100).toFixed(1)}%`);
  }
}

let id = 0, prev = 0, inView = false;
const loop = (ms) => {
  frame(Math.min((ms - prev) / 1000, 0.05));
  prev = ms;
  id = requestAnimationFrame(loop);
};
new IntersectionObserver(([e]) => {
  inView = e.isIntersecting;
  cancelAnimationFrame(id);
  if (inView) { prev = performance.now(); id = requestAnimationFrame(loop); } else if (st.on) lift();
}).observe(sec); // the whole band, so scrolling down to the tracklist on a phone keeps it playing
document.addEventListener('visibilitychange', () => { if (document.hidden && st.on) lift(); });

/* ---------- signal chain ---------- */
const chain = $('.chain');
$$('[data-engine]', chain).forEach((b) => b.addEventListener('click', () => {
  chain.dataset.engine = b.dataset.engine;
  $$('button[data-engine]', chain).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
}));
})();
