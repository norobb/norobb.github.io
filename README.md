# norobb.github.io

My personal site: who I am, Untis Neo, Dayflow, Outify as a playable turntable, and 3D shapes you can spin, a scroll-driven 3D phone and physics blocks.

Plain HTML, CSS and JavaScript, no build step. GitHub Pages serves the `main` branch as it is.

- `index.html`: the page
- `style.css`, `tokens.css`, `base.css`: styles (colours and fonts live in `tokens.css`)
- `hero3d.js`: the three.js hero scene
- `main.js`: scroll effects, marquee, physics toybox, tilt
- `toys.js`: small interactive bits, the Untis Neo timetable and grade calculator, and most easter eggs (each one also works by touch) (runs after `main.js`; the egg counter, `egg(id)`, lives in `main.js`)
- `outify.js`: the Outify turntable, Web Audio beats, synced lyrics, signal chain (runs after `main.js`)
- `images/`: app screenshots
- `manifest.webmanifest`, `icon-*.png`: makes the site installable
- `sw.js`: service worker, so the site loads offline after one visit
- `404.html`: not-found page, also shown offline for pages never opened

A new file that the page loads goes into the precache list in `sw.js`; `python3 check_pwa.py` tells you if one is missing.

Preview locally: `python3 -m http.server` and open http://localhost:8000
