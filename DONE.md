# Sprachumschalter Englisch/Deutsch

Unter der Navigation gibt es jetzt „EN“ und „DE“. Englisch bleibt Standard, die Wahl wird gemerkt, `?lang=de` ist ein teilbarer Link. Übersetzt ist alles Sichtbare und Vorgelesene auf der Startseite, auch Dayflow-Nachspiel, Stundenplan, Noten, Outify und Ostereier. Committet auf dem Branch, nichts gepusht oder deployt.

## Ausprobieren

    cd ~/sleepytoken/2026-12-23-5/norobb-s-website-sprachumschalter-englis
    python3 -m http.server --bind 127.0.0.1     # dann http://localhost:8000/?lang=de

## Geprüft

- `python3 check_i18n.py` (jeder sichtbare Text in `index.html` hat Deutsch) und `node --check` auf alle JS-Dateien.
- Headless-Chromium: Umschalten hin und zurück, Wahl bleibt, getippte Nachricht bleibt, englische Überschriften danach unverändert, ohne JavaScript Englisch ohne Umschalter, mit gesperrtem Speicher funktioniert es, keine Konsolenfehler, kein Überlauf oder abgeschnittener Text bei 320/390/1280 px.
- Auf Deutsch: Dayflow, Stundenplan, Noten, Outify, Rückwärts-Track, Flappy, Dash-Schließen, Kody-Dialog, Formular-Fehlermeldung.
- formsubmit.co und api.github.com waren blockiert: Es ging keine Mail raus, die Live-Sätze von GitHub („Letzter Push …“) sind **nicht** im Browser gesehen.

## Von Hand prüfen

- [ ] Übersetzung gegenlesen: klingt es nach dir? (auch Track-Titel, „sträwkcüR“, Lehrernamen)
- [ ] Credit für Kode Dot ist übersetzt. Falls ein fester englischer Wortlaut vereinbart ist, zurückstellen (`toys.js`, `index.html` von Kody Runner wurde nicht angefasst).
- [ ] Platz und Aussehen des Umschalters.
- [ ] Echtes Handy: umschalten, Spiele, Ton.
- [ ] Nach einem Deploy: `/DONE.md` und `/check_i18n.py` sind nicht erreichbar.
- [ ] Beim Mergen mit `/now`, Devlog und Projektkarten: Konflikte in `index.html`, `main.js`, `_config.yml`, `DONE.md`. Neue Texte dort brauchen `data-de` bzw. `tr()`, und neue Seiten haben noch keinen Umschalter.

## Bewusst nicht übersetzt

Kody Runner selbst, Screenshots, `og.jpg`, Meta-/OG-Tags, Betreff der Formular-Mail.

## Abweichungen

- Der JS-Helfer heißt `tr` statt `t` (`t` war schon belegt).
- Kein Git-Name konfiguriert: Die Commits tragen den Autor der bisherigen Commits, ohne die Git-Konfiguration zu ändern.
