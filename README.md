# norobb.github.io

My personal site: who I am, Longcut, Dayflow, Untis Neo, Outify as a playable turntable, and 3D shapes you can spin, a scroll-driven 3D phone and physics blocks.

Plain HTML, CSS and JavaScript, no build step. GitHub Pages serves the `main` branch as it is.

- `index.html`: the page
- `now/index.html`: the `/now` page, written by hand (update its date when you change it)
- `style.css`, `tokens.css`, `base.css`: styles (colours and fonts live in `tokens.css`)
- `hero3d.js`: the three.js hero scene
- `main.js`: scroll effects, marquee, physics toybox, tilt
- `toys.js`: small interactive bits, the Untis Neo timetable and grade calculator, and most easter eggs (each one also works by touch) (runs after `main.js`; the egg counter, `egg(id)`, lives in `main.js`)
- `outify.js`: the Outify turntable, Web Audio beats, synced lyrics, signal chain (runs after `main.js`)
- `longcut.js`, `longcut-worker.js`: the Longcut section (map, fingerpost, 3D race, zoom out, and the easter egg behind `?egg=umweg`). The router is the app's own, loaded from `/longcut/` (the [longcut](https://github.com/norobb/longcut) Pages site); to preview it locally, serve that site's files under `/longcut/`
- `data/longcut-map.json`: simplified map of Manhattan (© OpenStreetMap contributors, ODbL), land outlines (Natural Earth) and an example route for when `/longcut/` is not there
- `fonts/`: National Park, subset to Latin (SIL Open Font License)
- `images/`: app screenshots
- `i18n.js`: English/German switch (`?lang=de`, remembered in the browser). New texts need `data-de` / `data-de-<attribute>` in the HTML or `tr('English', 'Deutsch')` in JS; `python3 check_i18n.py` finds HTML texts without German
- `devlog/`: one HTML page per entry, the list (`index.html`) and the RSS feed (`feed.xml`)
- `github.js`: GitHub requests for every page, kept 5 minutes; `node check_github.mjs` tests it
- `check_a11y.mjs`: keyboard, contrast, reduced motion, mobile and lazy loading in a headless Chromium; `node check_a11y.mjs`
- `now.js`: /now, with commits and projects live from GitHub
- `devlog.js`: adds the newest releases to the devlog list
- `build_feed.py`: writes the RSS feed from the entries and GitHub releases; `.github/workflows/feed.yml` runs it every hour
- `check_devlog.py`: checks that devlog pages, list and feed agree
- `check_facts.py`: checks that the baked-in version numbers are not older than the releases in the RSS feed
- `manifest.webmanifest`, `icon-*.png`: makes the site installable
- `sw.js`: service worker, so the site loads offline after one visit; `node check_sw.mjs` tests it
- `404.html`: not-found page, also shown offline for pages never opened

A new file that the page loads goes into the precache list in `sw.js`; `python3 check_pwa.py` tells you if one is missing.

Preview locally: `python3 -m http.server` and open http://localhost:8000

## New devlog entry

1. Copy an entry to `devlog/YYYY-MM-DD-slug.html` and change `<title>`, the meta description (the excerpt), the canonical URL, the date, the heading and the text.
2. Add a card at the top of the list in `devlog/index.html` with the same date, title and excerpt.
3. Run `python3 build_feed.py` to update `devlog/feed.xml`.
4. Add the page to `OWN` in `sw.js`; German goes into `data-de` (the feed stays English).
5. Run `python3 check_devlog.py`, `python3 check_i18n.py` and `python3 check_pwa.py`.
