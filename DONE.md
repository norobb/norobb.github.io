# Release und Sterne auf den Projektkarten

## Was gemacht ist
- Dayflow, Untis Neo, Outify und Googly Eyes zeigen „Latest release X · ★ N stars“, die ESP32-Karte nur die Sterne (kein Release). Bei 0 Sternen wird nichts angezeigt.
- `main.js`: Jede GitHub-Abfrage fällt einzeln aus; die Werte im HTML bleiben dann stehen. Weiterhin 9 Anfragen pro Seitenaufruf.
- Fallback-Werte in `index.html` auf den Stand 2026-12-23 gebracht.

## Ausprobieren
`python3 -m http.server` und http://localhost:8000 öffnen.

## Geprüft
- `node --check main.js`.
- Wegwerf-Skript mit gefälschtem `fetch`: Erfolg, alle Abfragen fehlerhaft, offline, nur Commit-Abfragen fehlerhaft, 0/1/2 Sterne, Prerelease übersprungen, 9 Anfragen.
- Headless-Chromium bei 1280×720 und 375×740, fixierte Untis-Ansicht zusätzlich bei 1366×620 (dort sind die Abstände jetzt enger).

## Noch von Hand prüfen
- Gefällt Platz und Aussehen der Zeile? Bei Untis Neo und Outify steht die Version auch weiter unten in den Zahlen.
- Echtes Handy und Firefox/Safari, dazu ein Screenreader (der ★ soll nicht vorgelesen werden).
- Nach einem Deploy: `/DONE.md` soll 404 liefern (`exclude` in `_config.yml`, lokal nicht mit Jekyll getestet).
- Veralteter Text, nicht angefasst: „4 Android releases in November“ und die Dayflow-Journey endet bei 1.3, obwohl es 2.x gibt.
