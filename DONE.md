# Devlog mit RSS-Feed

Englisches Devlog unter `devlog/`: Übersicht, drei Einträge, RSS-2.0-Feed. Kein Build-Schritt. Dazu ein Nav-Link auf der Startseite, Feed-Autodiscovery, `check_devlog.py` und eine Anleitung für neue Einträge in `README.md`. Nichts gepusht oder deployt.

## Ausprobieren

    python3 check_devlog.py
    python3 -m http.server      # dann http://localhost:8000/devlog/

## Geprüft
- `check_devlog.py`: Exit 0; mit einem aus dem Feed entfernten Item Exit 1.
- Lokaler Server: Übersicht, drei Einträge und Feed liefern 200.
- Screenshots mit headless Chromium bei 1280 px und 390 px: Übersicht, ein Eintrag (Outify), Startseite. Nichts abgeschnitten.

## Von Hand zu prüfen
1. **Texte lesen.** Sie sprechen in Ich-Form in deinem Namen. Auswahl der drei Einträge und Daten (aus den Commits) behalten, ändern oder löschen.
2. **Feed-URL bestätigen** (`/devlog/feed.xml`) vor dem ersten Push; danach verlieren Abonnenten bei einem Umzug den Feed.
3. Nach dem Push: Jekyll-Ausgabe auf GitHub Pages (`DONE.md` und `check_devlog.py` müssen 404 liefern), Feed im W3C-Validator und in einem echten Reader.
4. Auf dem echten Handy ansehen.
5. Beim Mergen paralleler Branches auf Konflikte in `index.html` (Navigation), `style.css`, `README.md` und `_config.yml` achten.
