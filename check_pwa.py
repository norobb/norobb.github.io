#!/usr/bin/env python3
"""Checks manifest, icons and the precache list in sw.js. Run: python3 check_pwa.py"""
import json, re, struct, sys
from pathlib import Path

root = Path(__file__).parent
read = lambda name: (root / name).read_text(encoding="utf-8")
errors = []

sw = read("sw.js")
listed = {name: set(re.findall(r"'([^']+)'", re.search(rf"const {name} = \[(.*?)\];", sw, re.S)[1])) for name in ("OWN", "CDN")}
for path in listed["OWN"]:
    if not (root / (path.lstrip("/") + ("index.html" if path.endswith("/") else ""))).is_file():
        errors.append(f"precached file does not exist: {path}")

manifest = json.loads(read("manifest.webmanifest"))
for key in ("name", "short_name", "start_url", "display", "icons"):
    if not manifest.get(key):
        errors.append(f"manifest: {key} missing")
for icon in manifest.get("icons", []):
    data = (root / icon["src"].lstrip("/")).read_bytes()
    size = "%dx%d" % struct.unpack(">II", data[16:24])
    if size != icon["sizes"]:
        errors.append(f"{icon['src']}: is {size}, manifest says {icon['sizes']}")

# every page and script of the site, except the game, which is left out on purpose
for file in [*root.glob("*.js"), *root.glob("now/*.html"), *root.glob("devlog/*")]:
    path = "/" + file.relative_to(root).as_posix().removesuffix("index.html")
    if file.name != "sw.js" and path not in listed["OWN"]:
        errors.append(f"not precached in sw.js: {path}")

# everything the two pages and the stylesheet load must be precached
used = set(re.findall(r'<(?:img|script)\b[^>]*?\bsrc="([^"]+)"', read("index.html")))
for page in ("index.html", "404.html"):
    used |= set(re.findall(r'<link\b[^>]*?\brel="(?:stylesheet|icon|apple-touch-icon|manifest)"[^>]*?\bhref="([^"]+)"', read(page)))
    used |= set(re.findall(r'<link\b[^>]*?\bhref="([^"]+)"[^>]*?\brel="stylesheet"', read(page)))
used |= set(re.findall(r'@import url\("\./([^"]+)"\)', read("style.css")))
used |= {icon["src"] for icon in manifest.get("icons", [])}
imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', read("index.html"), re.S)[1])["imports"]
for spec in re.findall(r"from '(three[^']*)'", read("hero3d.js")):
    used.add(imports[spec] if spec in imports else spec.replace("three/addons/", imports["three/addons/"]))

font = re.search(r"const FONT_CSS = '([^']+)'", sw)[1]
for ref in sorted(used):
    if ref.startswith("https://"):
        ok = ref in listed["CDN"] or ref == font
    else:
        ok = "/" + ref.lstrip("/") in listed["OWN"]
    if not ok:
        errors.append(f"not precached in sw.js: {ref}")

print("\n".join(errors) or f"ok: {len(listed['OWN'])} own and {len(listed['CDN'])} CDN files")
sys.exit(bool(errors))
