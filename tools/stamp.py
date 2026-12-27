#!/usr/bin/env python3
"""Versionne les fichiers du site pour contourner le cache de GitHub Pages (10 min par fichier).

Écrit dans index.html une « import map » qui redirige chaque module js/… vers js/…?v=<empreinte du contenu> :
un navigateur ne peut plus mélanger d'anciens et de nouveaux modules après une mise à jour.
À lancer avant chaque commit :  python3 tools/stamp.py
"""
import hashlib, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
h = lambda p: hashlib.sha1(p.read_bytes()).hexdigest()[:8]
mods = sorted(p for p in (root / 'js').rglob('*.js'))
imap = {'imports': {'./' + p.relative_to(root).as_posix(): './' + p.relative_to(root).as_posix() + '?v=' + h(p) for p in mods}}
tag = '<script type="importmap">' + json.dumps(imap, separators=(',', ':')) + '</script>'

idx = root / 'index.html'
s = idx.read_text()
s = re.sub(r'<script type="importmap">.*?</script>\n?', '', s, flags=re.S)
s = s.replace('<script type="module" src="js/main.js', tag + '\n<script type="module" src="js/main.js', 1)
s = re.sub(r'src="js/main\.js(\?v=\w+)?"', f'src="js/main.js?v={h(root / "js/main.js")}"', s)
s = re.sub(r'href="css/style\.css(\?v=\w+)?"', f'href="css/style.css?v={h(root / "css/style.css")}"', s)
idx.write_text(s)
print(f'{len(mods)} modules versionnés')
