#!/usr/bin/env python3
"""Checks that the hand-written devlog pages, list and feed agree. Run: python3 check_devlog.py"""
import re
import sys
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import format_datetime
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEVLOG = ROOT / 'devlog'
BASE = 'https://norobb.github.io/devlog/'
errors = []


def check(ok, message):
    if not ok:
        errors.append(message)


def one(pattern, text, where):
    found = re.search(pattern, text, re.S)
    check(found, f'{where}: missing {pattern}')
    return unescape(found[1]) if found else ''


# entry pages are the source of truth: name -> (date, title, excerpt)
pages = {}
for path in DEVLOG.glob('*.html'):
    if path.name == 'index.html':
        continue
    html = path.read_text()
    date = one(r'<time datetime="([^"]+)"', html, path.name)
    check(path.name.startswith(date + '-'), f'{path.name}: file name and date {date} differ')
    pages[path.name] = (date, one(r'<h1[^>]*>(.*?)</h1>', html, path.name),
                        one(r'<meta name="description" content="([^"]*)"', html, path.name))

index = (DEVLOG / 'index.html').read_text()
listed = {}
for card in re.findall(r'<li class="jcard.*?</li>', index, re.S):
    name = one(r'<a href="([^"]+)"', card, 'index.html')
    listed[name] = (one(r'<time datetime="([^"]+)"', card, name), one(r'<a [^>]*>(.*?)</a>', card, name),
                    one(r'<p[^>]*>(.*?)</p>', card, name))

feed, links, stamps = {}, [], []
try:
    channel = ET.parse(DEVLOG / 'feed.xml').find('channel')
    for tag in ('title', 'link', 'description', 'language', 'lastBuildDate'):
        check(channel.findtext(tag), f'feed.xml: channel has no <{tag}>')
    for item in channel.findall('item'):
        link, stamp = item.findtext('link', ''), item.findtext('pubDate', '')
        release = re.match(r'https://github\.com/norobb/[^/]+/releases/tag/', link)
        check(link.startswith(BASE) or release, f'feed.xml: neither a devlog page nor a release: {link}')
        check(item.findtext('guid') == link, f'feed.xml: guid differs from link {link}')
        when = datetime.strptime(stamp, '%a, %d %b %Y %H:%M:%S %z')
        check(format_datetime(when) == stamp, f'feed.xml: wrong weekday or format: {stamp}')
        links.append(link)
        stamps.append(when)
        if release:
            continue  # only written entries have a page to compare with
        feed[link.removeprefix(BASE)] = (when.date().isoformat(), item.findtext('title'), item.findtext('description'))
    check(len(links) == len(set(links)), 'feed.xml: duplicate item')
    check(stamps == sorted(stamps, reverse=True), 'feed.xml: not newest first')
    newest = channel.findtext('item/pubDate')
    check(channel.findtext('lastBuildDate') == newest, f'feed.xml: lastBuildDate should be {newest}')
except (ET.ParseError, ValueError, AttributeError) as error:
    errors.append(f'feed.xml: {error}')

for where, found in (('index.html', listed), ('feed.xml', feed)):
    for name in sorted(pages.keys() | found.keys()):
        check(pages.get(name) == found.get(name), f'{where}: {name}: page has {pages.get(name)}, {where} has {found.get(name)}')
    dates = [entry[0] for entry in found.values()]
    check(dates == sorted(dates, reverse=True), f'{where}: not newest first')

for path in [ROOT / 'index.html', *DEVLOG.glob('*.html')]:
    html = path.read_text()
    check(f'type="application/rss+xml" title="norobb devlog" href="{BASE}feed.xml"' in html, f'{path.name}: no feed autodiscovery')
    for url in re.findall(r'(?:href|src)="([^"]+)"', html):
        if not re.match(r'[a-z]+:|#|//', url):
            target = path.parent / url.split('#')[0]
            check(target.is_file() or (target / 'index.html').is_file(), f'{path.name}: broken link {url}')

print('\n'.join(errors) or f'devlog ok: {len(pages)} entries')
sys.exit(1 if errors else 0)
