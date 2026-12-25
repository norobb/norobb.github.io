#!/usr/bin/env python3
"""Fails if a page shows or reads out a text that has no German version. JS strings are not checked."""
import glob
import sys
from html.parser import HTMLParser

SAME = {  # names and words that read the same in German
    'norobb', 'Dayflow', 'Untis Neo', 'Outify', 'Longcut', 'GitHub', 'UntisPlus', 'librespot', 'Soloist', 'Spotify', 'PCM',
    'Kotlin', 'Flutter', 'TypeScript', 'JavaScript', 'ESP32', 'C++', 'Swift', 'Android', 'abc', 'rpm', '45 rpm',
    'Kotlin, Compose', '1.1 Screen Intelligence', '1.3 Screen agent', 'Googly Eyes', 'Player', 'Carl Becker',
    'neozeo · carlbecker.de', 'Jaron Kramer', 'jkramer5103 · jkramertech.com', 'Discord: norobb', '(optional)',
    'Kotlin 75%', 'TypeScript 23%', '2%', 'Kotlin 81%', 'Rust 19%', '99%', 'EN', 'DE', 'English', 'Deutsch',
    'Language / Sprache', '© OpenStreetMap', '…', 'Screenshot', 'Devlog', 'Now', 'RSS', 'Bluey', ',', '.', '4', 'n', 'o', 'r', 'b',
}
ATTRS = ('alt', 'aria-label', 'title', 'placeholder')
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []  # (tag, translated)
        self.body = False
        self.missing = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.body |= tag == 'body'
        for k in ATTRS:
            v = (a.get(k) or '').strip()
            if self.body and v and f'data-de-{k}' not in a and v not in SAME:
                self.missing.append((self.getpos()[0], f'{k}="{v}"'))
        if tag not in VOID:
            inherited = bool(self.stack) and self.stack[-1][1]
            self.stack.append((tag, inherited or 'data-de' in a or tag in ('script', 'style')))

    def handle_endtag(self, tag):
        while self.stack and self.stack.pop()[0] != tag:
            pass

    def handle_data(self, data):
        text = ' '.join(data.split())
        if self.body and any(c.isalpha() for c in text) and not (self.stack and self.stack[-1][1]) and text not in SAME:
            self.missing.append((self.getpos()[0], text))


def missing(source):
    c = Check()
    c.feed(source)
    return c.missing


assert missing('<body><p>Hello</p><img alt="A cat"></body>') and not missing('<body><p data-de="Hallo"><b>Hello</b></p></body>')
pages = sys.argv[1:] or ['index.html', '404.html', 'now/index.html', *sorted(glob.glob('devlog/*.html'))]
found = [(page, *miss) for page in pages for miss in missing(open(page, encoding='utf-8').read())]
for page, line, text in found:
    print(f'{page}:{line}: no German for {text!r}')
sys.exit(1 if found else 0)
