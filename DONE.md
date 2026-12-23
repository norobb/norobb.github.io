# PWA, offline, 404

## Was entstanden ist
- `manifest.webmanifest` und drei Icons: die Seite ist installierbar.
- `sw.js`: nach einem Online-Besuch lädt die Startseite ohne Netz (Styles, Bilder, 3D, Physik, Scrollen, Schrift). Eigene Dateien kommen online immer frisch aus dem Netz, jsDelivr und Fontshare-Schriften aus dem Cache.
- `404.html` mit antippbarer Null. Offline erscheint sie auch für noch nie geöffnete Seiten.
- `check_pwa.py`: meldet Dateien, die in der Precache-Liste fehlen.

## Ausprobieren
    python3 check_pwa.py
    python3 -m http.server    # http://localhost:8000 öffnen, Server stoppen, neu laden

## Geprüft
- `check_pwa.py` läuft durch; ohne `toys.js` bzw. Lenis in der Liste schlägt es fehl.
- `node --check` für `sw.js` und `main.js`.
- Headless-Chromium gegen einen lokalen Server: keine Manifest- oder Installierbarkeitsfehler; Server aus und Netz gesperrt: Startseite vollständig, keine fehlgeschlagenen Anfragen (außer `api.github.com`), keine Exceptions; `/?x=1` und 404 offline; Weiterleitung `/kody-runner` → `/kody-runner/`; geänderter Stand online sofort sichtbar.

## Von Hand zu prüfen (nach Merge und Deploy)
- [ ] Android (Chrome): „App installieren“, Icon und seine Maske ansehen.
- [ ] iPhone (Safari): „Zum Home-Bildschirm“, starten, Flugmodus, neu öffnen.
- [ ] `https://norobb.github.io/gibt/es/nicht` zeigt die neue 404.
- [ ] Projektseiten (z. B. `/dayflow-assistant/`) kurz öffnen: der Worker gilt für die ganze Domain, also auch für sie (network-first). Offline zeigen noch nie besuchte Unterseiten dort deine 404.

## Offen und zu wissen
- Kody Runner ist nicht vorab gecacht („keine Kode-Dot-Arbeit“): offline ohne früheren Aufruf erscheint an seiner Stelle die 404.
- Live-Zahlen von GitHub und das Nachrichtenformular brauchen Netz.
- Neue Seitendateien (auch aus anderen Nacht-Branches) in `sw.js` eintragen, `check_pwa.py` meldet sie. `DONE.md` kann beim Mergen kollidieren.
- Nicht gepusht, nicht deployt.
