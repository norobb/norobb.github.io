#!/usr/bin/env python3
"""Writes devlog/feed.xml from the devlog pages and the GitHub releases. Run by .github/workflows/feed.yml; by hand: python3 build_feed.py"""
import json
import os
import re
import urllib.request
from datetime import datetime
from email.utils import format_datetime
from html import escape, unescape
from pathlib import Path
from zoneinfo import ZoneInfo

DEVLOG = Path(__file__).resolve().parent / 'devlog'
BASE = 'https://norobb.github.io/devlog/'
REPOS = {'dayflow-assistant': 'Dayflow', 'Outify': 'Outify', 'Untis_Neo': 'Untis Neo'}  # same projects as devlog.js


def pages():
    for path in DEVLOG.glob('*.html'):
        if path.name != 'index.html':
            html = path.read_text(encoding='utf-8')
            find = lambda pattern: unescape(re.search(pattern, html, re.S)[1])
            when = datetime.fromisoformat(find(r'<time datetime="([^"]+)"') + 'T12:00:00').replace(tzinfo=ZoneInfo('Europe/Berlin'))
            yield when, find(r'<h1[^>]*>(.*?)</h1>'), BASE + path.name, find(r'<meta name="description" content="([^"]*)"')


def notes(body):
    """The first three bullet points as plain text, like ghNotes in github.js."""
    lines = [line[2:] for line in (body or '').splitlines() if re.match(r'[-*] ', line)][:3]
    text = ' '.join(re.sub(r'\*\*|`', '', re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', line)).strip() for line in lines)
    return re.sub(r'[\x00-\x1f\ufffe\uffff]', '', text) or 'A new release, straight from GitHub.'


def releases(repo, name):
    request = urllib.request.Request(f'https://api.github.com/repos/norobb/{repo}/releases?per_page=100')
    if token := os.environ.get('GITHUB_TOKEN'):
        request.add_header('Authorization', f'Bearer {token}')
    # an error stops the script here, so the old feed stays
    with urllib.request.urlopen(request, timeout=30) as response:
        done = [r for r in json.load(response) if not r['draft'] and not r['prerelease']]
    for r in sorted(done, key=lambda r: r['published_at'], reverse=True)[:5]:
        version = re.sub(r'^v|-norobb$', '', r['tag_name'])
        yield datetime.fromisoformat(r['published_at']), f'{name} {version}', r['html_url'], notes(r['body'])


def build(entries):
    entries = sorted(entries, key=lambda e: (e[0], e[2]), reverse=True)
    items = ''.join(f'''    <item>
      <title>{escape(title, quote=False)}</title>
      <link>{escape(link)}</link>
      <guid>{escape(link)}</guid>
      <pubDate>{format_datetime(when)}</pubDate>
      <description>{escape(escape(text, quote=False), quote=False)}</description>
    </item>
''' for when, title, link, text in entries)  # readers treat a description as HTML, hence escaped twice
    return f'''<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>norobb devlog</title>
    <link>{BASE}</link>
    <description>Short notes on what changes on norobb’s site and in the projects on it.</description>
    <language>en</language>
    <lastBuildDate>{format_datetime(entries[0][0])}</lastBuildDate>
    <atom:link href="{BASE}feed.xml" rel="self" type="application/rss+xml"/>
{items}  </channel>
</rss>
'''


assert notes('Hi\n- **A** `b` [c](http://x)\r\n* d') == 'A b c d'
if __name__ == '__main__':
    found = [*pages(), *(entry for repo, name in REPOS.items() for entry in releases(repo, name))]
    (DEVLOG / 'feed.xml').write_text(build(found), encoding='utf-8')
    print(f'feed.xml: {len(found)} entries')
