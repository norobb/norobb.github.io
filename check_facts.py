#!/usr/bin/env python3
"""Checks that the baked-in version numbers are not older than the releases in devlog/feed.xml. Run: python3 check_facts.py"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
feed = (ROOT / 'devlog/feed.xml').read_text()
home = (ROOT / 'index.html').read_text()
now = (ROOT / 'now/index.html').read_text()
errors = []


def key(version):
    return tuple(map(int, version.split('.')))


def newest(repo):
    found = re.findall(rf'<link>https://github\.com/norobb/{repo}/releases/tag/v?(\d+(?:\.\d+)+)', feed)
    return max(found, key=key, default=None)


def check(where, shown, latest):
    if not shown:
        errors.append(f'{where}: no version found')
    elif key(max(shown, key=key)) < key(latest):
        errors.append(f'{where}: shows {max(shown, key=key)}, newest release is {latest}')


# the feed keeps only the latest few releases, so a project may be missing from it
for repo, start in (('dayflow-assistant', 'data-repo="dayflow-assistant"'), ('Untis_Neo', 'data-repo="Untis_Neo"'), ('Outify', 'data-repo="Outify"')):
    latest = newest(repo)
    if not latest:
        continue
    # each block with data-repo runs up to the next <section>
    blocks = [part.split('<section')[0] for part in home.split(start)[1:]]
    shown = [v for block in blocks for v in re.findall(r'data-gh="release">v?([\d.]+)<', block)]
    check(f'index.html {repo}', shown, latest)

latest = newest('Outify')
if not latest:
    errors.append('devlog/feed.xml: no Outify release')
else:
    text = re.search(r'<p data-de="([^"]*?2\.\d[^"]*)">([^<]*)</p>', now)
    for language, shown in (('DE', text and text[1]), ('EN', text and text[2])):
        check(f'now/index.html Outify {language}', re.findall(r'\b\d+\.\d+\.\d+\b', shown or ''), latest)

print('\n'.join(errors) or 'facts ok')
sys.exit(1 if errors else 0)
