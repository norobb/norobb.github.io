# `/now`: fertig, noch von Hand zu prüfen

Neu: `now/index.html` (Stand 23.12.2026), Link „Now“ in der Navigation der Startseite. Nichts gepusht oder deployt.

Ansehen: `python3 -m http.server` und http://localhost:8000/now/ öffnen.

## Von Hand prüfen

- [ ] Texte gegenlesen. Sie sind in deinem Namen geschrieben, vor allem „Shipping fast“ und die ESP32-Zeile.
- [ ] Projektauswahl: Outify, Website, ESP32; „Also on the workbench“: Dayflow, Untis Neo, Bluey (laut deinem Profil-README).
- [ ] Am echten Handy ansehen (geprüft wurde nur Headless-Chromium).
- [ ] Nach dem Deploy: `/now/` lädt, `/DONE` und `/DONE.md` sind nicht erreichbar.
- [ ] Beim Ändern der Seite das Datum mitziehen (`now/index.html`, Text und `datetime`).

Außerdem geändert: In `style.css` gelten die Kachel-Regeln von `.more` jetzt nur noch für Links direkt im `li`.
