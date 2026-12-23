/* Outify turntable: features are tracks, the lyrics explain them. main.js runs first and provides $, $$, reduced */
(() => {
const TRACKS = [
  { side: 'A', title: tr('Two engines', 'Zwei Engines'), bpm: 92, root: 57, prog: 'minor', lines: tr(['librespot, written in Rust, streams the music', 'When Spotify won’t hand it the keys', 'Soloist, Spotify’s own player, takes over', 'Up to lossless, right on your phone'], ['librespot, in Rust geschrieben, streamt die Musik', 'Wenn Spotify ihm die Schlüssel nicht gibt', 'übernimmt Soloist, Spotifys eigener Player', 'bis verlustfrei, direkt auf deinem Handy']) },
  { side: 'A', title: tr('Offline, finally', 'Endlich offline'), bpm: 118, root: 60, prog: 'major', four: true, lines: tr(['Download playlists, albums and liked songs', 'AAC, or FLAC up to 24 bit', 'It all happens in the background', 'while your own music keeps playing'], ['Lade Playlists, Alben und Lieblingssongs', 'AAC, oder FLAC bis 24 Bit', 'Alles läuft im Hintergrund', 'während deine Musik weiterspielt']) },
  { side: 'A', title: tr('Never stops', 'Hört nie auf'), bpm: 104, root: 62, prog: 'minor', arp: true, lines: tr(['After one song, an album or a playlist', 'Autoplay finds similar music', 'Smart shuffle spreads out the same artist', 'and saves what you just heard for later'], ['Nach einem Song, Album oder Playlist', 'findet Autoplay ähnliche Musik', 'Smart Shuffle verteilt denselben Artist', 'und hebt eben Gehörtes für später auf']) },
  { side: 'A', title: tr('Jam session', 'Jam-Session'), bpm: 124, root: 55, prog: 'major', four: true, arp: true, lines: tr(['Start a Jam, invite your friends', 'Guests see the host’s queue', 'Radio, queue and synced lyrics', 'like the ones you are reading right now'], ['Starte einen Jam, lad deine Freunde ein', 'Gäste sehen die Warteschlange des Hosts', 'Radio, Warteschlange und synchrone Texte', 'wie die, die du gerade liest']) },
  { side: 'B', title: tr('Drive', 'Unterwegs'), bpm: 110, root: 52, prog: 'minor', four: true, arp: true, lines: tr(['Android Auto, right on the dashboard', 'Home, recently played and liked songs', 'Playlists, albums, artists and search', 'and your eyes stay on the road'], ['Android Auto, direkt auf dem Armaturenbrett', 'Start, zuletzt gehört und Lieblingssongs', 'Playlists, Alben, Artists und Suche', 'und deine Augen bleiben auf der Straße']) },
  { side: 'B', title: 'Hey Google', bpm: 96, root: 53, prog: 'major', lines: tr(['“Play something on Outify”', 'Gemini and Google Assistant listen', 'A widget on your home screen', 'and shortcuts on the app icon'], ['„Play something on Outify“', 'Gemini und Google Assistant hören zu', 'Ein Widget auf deinem Startbildschirm', 'und Shortcuts auf dem App-Icon']) },
  { side: 'B', title: tr('Knows your taste', 'Kennt deinen Geschmack'), bpm: 100, root: 59, prog: 'minor', arp: true, lines: tr(['Search ranked by what you play', 'The version you would pick comes first', '“New for you” on the home screen', 'and other people’s profiles too'], ['Die Suche sortiert nach dem, was du hörst', 'Deine Lieblingsversion kommt zuerst', '„Neu für dich“ auf dem Startbildschirm', 'und Profile von anderen auch']) },
  { side: 'B', title: tr('Your recap', 'Dein Rückblick'), bpm: 86, root: 60, prog: 'major', lines: tr(['Minutes, plays and top artists', 'Your top songs and podcasts', 'for the year or the last 30 days', 'Thanks for listening ♪'], ['Minuten, Wiedergaben und Top-Artists', 'Deine Top-Songs und Podcasts', 'fürs Jahr oder die letzten 30 Tage', 'Danke fürs Zuhören ♪']) },
];
// the easter egg: spin the record backwards and this track appears, played in reverse
const HIDDEN = { side: 'B', n: 'B5', title: tr('sdrawkcaB', 'sträwkcüR'), bpm: 90, root: 57, prog: 'minor', arp: true, rev: true, lines: tr(['You spun it the wrong way round', 'and found the track nobody lists', 'Every page hides a few more of these', 'Keep poking around ♪'], ['Du hast sie falsch herum gedreht', 'und den Track gefunden, der nirgends steht', 'Die Seite versteckt noch mehr davon', 'Stöber weiter ♪']) };
const no = (t, i) => t.n || `${t.side}${(i % 4) + 1}`;
const PROGS = { // chords as semitones from the root, lowest note first
  minor: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
  major: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
};
const BEATS = 32, LINE = 8; // 8 bars of 4/4, one lyric line every 2 bars
const dur = (t) => (BEATS * 60) / t.bpm;
const OMEGA = 200; // 33⅓ rpm in degrees per second
const VOL = 0.8;

const sec = $('#outify'), rec = $('#ofy-record'), disc = $('.record__disc', rec), arm = $('#ofy-arm');
const now = $('#ofy-now'), linesEl = $('#ofy-lines'), side = $('#ofy-side');
const playBtn = $('#ofy-play'), speedBtn = $('#ofy-speed'), soundBtn = $('#ofy-sound');
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lrc = (s) => `[${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}]`;

/* ---------- tracklist ---------- */
const addTrack = (t, i) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'trk';
  b.innerHTML = '<span class="trk__n"></span><span class="trk__t"></span><span class="trk__d"></span><span class="trk__eq" aria-hidden="true"><i></i><i></i><i></i></span>';
  b.querySelector('.trk__n').textContent = no(t, i);
  b.querySelector('.trk__t').textContent = t.title;
  b.querySelector('.trk__d').textContent = fmt(dur(t));
  b.addEventListener('click', () => (st.i === i && st.on ? lift() : drop(i)));
  li.append(b);
  $(t.side === 'A' ? '#ofy-tracks-a' : '#ofy-tracks-b').append(li);
  return b;
};
const trackBtns = TRACKS.map(addTrack);
function unlock() {
  if (TRACKS.includes(HIDDEN)) return;
  TRACKS.push(HIDDEN);
  trackBtns.push(addTrack(HIDDEN, TRACKS.length - 1));
  egg('backwards');
  drop(TRACKS.length - 1);
}

/* ---------- synth: each track is computed sample by sample once, so scratching can bend its speed.
   Plain JS instead of OfflineAudioContext: thousands of audio nodes took seconds to render, this takes milliseconds ---------- */
const SR = 44100, buffers = [];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;
const tri = (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5);
const noise = () => Math.random() * 2 - 1;
function render(t) {
  const beat = 60 / t.bpm, len = dur(t), n = Math.ceil(len * SR), out = new Float32Array(n);
  const add = (at, secs, fn) => {
    const i0 = Math.floor(at * SR), m = Math.min(n - i0, Math.ceil(secs * SR));
    for (let k = 0; k < m; k++) out[i0 + k] += fn(k / SR);
  };
  const fade = (tt, secs) => Math.exp((-5 * tt) / secs);
  const kick = (at) => add(at, 0.35, (tt) => Math.sin(TAU * (45 * tt + 3.15 * (1 - Math.exp(-tt / 0.03)))) * 0.9 * fade(tt, 0.35));
  const snare = (at) => add(at, 0.18, (tt) => (noise() * 0.7 + Math.sin(TAU * 190 * tt) * 0.3) * 0.3 * fade(tt, 0.18));
  const hat = (at, secs, vol) => { let prev = 0; add(at, secs, (tt) => { const r = noise(), v = r - prev; prev = r; return v * vol * fade(tt, secs); }); };
  const voice = (f, at, secs, vol, attack, wave = tri) => { let y = 0; add(at, secs, (tt) => { y += (wave(f * tt) - y) * 0.3; return y * vol * Math.min(1, tt / attack) * fade(tt, secs); }); };
  const square = (ph) => (ph % 1 < 0.5 ? 1 : -1);
  const prog = PROGS[t.prog];
  for (let b = 0; b < BEATS; b++) {
    const at = b * beat, chord = prog[Math.floor(b / LINE)], swing = t.four ? 0.5 : 0.58;
    if (t.four || b % 2 === 0) kick(at);
    if (b % 2 === 1) snare(at);
    hat(at, 0.04, 0.1);
    hat(at + beat * swing, t.four ? 0.12 : 0.04, t.four ? 0.12 : 0.06);
    voice(hz(t.root - 24 + chord[0]), at + (t.four ? beat / 2 : 0), beat * 0.45, 0.45, 0.005);
    if (b % LINE === 0) chord.forEach((m) => voice(hz(t.root + m), at, beat * LINE, 0.09, 0.4));
    if (t.arp) for (let k = 0; k < 4; k++) voice(hz(t.root + 12 + chord[(b * 4 + k) % 3]), at + (k * beat) / 4, beat / 5, 0.05, 0.003, square);
  }
  for (let k = 0; k < len * 12; k++) add(Math.random() * len, 0.002, () => noise() * 0.12); // vinyl crackle
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i]); // soft clip instead of a compressor
  if (t.rev) out.reverse();
  return out;
}
// shortcut: renders on the main thread (a few ms per track), move to a worker if tracks get much longer
const load = (i) => (buffers[i] ??= Promise.resolve().then(() => {
  const data = render(TRACKS[i]), buf = ctx.createBuffer(1, data.length, SR);
  buf.getChannelData(0).set(data);
  return buf;
}));

let ctx = null, master = null, src = null, srcHead = 0;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iOS: play even when the ring switch is on silent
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
  side.textContent = `${tr('Side', 'Seite')} ${t ? t.side : 'A'}`;
  now.textContent = st.on ? `${tr('Now playing', 'Es läuft')} ${no(t, st.i)}, ${t.title}`
    : t ? tr(`Needle up on ${t.title}.`, `Nadel oben bei ${t.title}.`) : tr('Needle up. Pick a track.', 'Nadel oben. Such dir einen Track aus.');
  playBtn.textContent = st.on ? tr('Lift the needle', 'Nadel abheben') : tr('Drop the needle', 'Nadel auflegen');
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
  soundBtn.textContent = st.sound ? tr('Sound on', 'Ton an') : tr('Sound off', 'Ton aus');
});

/* ---------- scratching: the record follows your finger, its speed is the playback rate ---------- */
const angleAt = (e) => {
  const r = rec.getBoundingClientRect();
  return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
};
rec.addEventListener('pointerdown', (e) => {
  rec.setPointerCapture(e.pointerId);
  st.drag = { a: angleAt(e), acc: 0, moved: 0, back: 0 };
  audio();
});
rec.addEventListener('pointermove', (e) => {
  if (!st.drag) return;
  const a = angleAt(e);
  const d = ((a - st.drag.a + 540) % 360) - 180;
  st.drag.a = a; st.drag.acc += d; st.drag.moved += Math.abs(d);
  st.angle += d;
  st.drag.back = Math.max(0, st.drag.back - d); // degrees turned backwards, forward turns pay it off
  if (st.drag.back > 720) unlock();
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
