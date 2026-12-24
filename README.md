# norobb.github.io

My personal site: who I am, Untis Neo, Dayflow, Outify as a playable turntable, and 3D shapes you can spin, a scroll-driven 3D phone and physics blocks.

Plain HTML, CSS and JavaScript, no build step. GitHub Pages serves the `main` branch as it is.

- `index.html`: the page
- `now/index.html`: the `/now` page, written by hand (update its date when you change it)
- `style.css`, `tokens.css`, `base.css`: styles (colours and fonts live in `tokens.css`)
- `hero3d.js`: the three.js hero scene
- `main.js`: scroll effects, marquee, physics toybox, tilt
- `toys.js`: small interactive bits, the Untis Neo timetable and grade calculator, and most easter eggs (each one also works by touch) (runs after `main.js`; the egg counter, `egg(id)`, lives in `main.js`)
- `outify.js`: the Outify turntable, Web Audio beats, synced lyrics, signal chain (runs after `main.js`)
- `images/`: app screenshots
- `i18n.js`: English/German switch (`?lang=de`, remembered in the browser). New texts need `data-de` / `data-de-<attribute>` in the HTML or `tr('English', 'Deutsch')` in JS; `python3 check_i18n.py` finds HTML texts without German

Preview locally: `python3 -m http.server` and open http://localhost:8000
