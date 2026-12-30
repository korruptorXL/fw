#!/usr/bin/env python3
"""Bouwt dist/index.html (inhoud voor de artifact-wrapper) en dist/test.html (volledig document)."""
import json, pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
js_files = sorted((src / 'js').glob('*.js'))
# Het Engels naast het Nederlands zetten (src/i18n/en.json); stopt als er een vertaling ontbreekt. Eerst eenmalig: npm ci
tr = subprocess.run(['node', str(root / 'tools' / 'vertaal.js'), str(src / 'js'), str(src / 'i18n' / 'en.json')], capture_output=True, text=True)
if tr.stderr: print(tr.stderr, file=sys.stderr)
if tr.returncode: sys.exit(1)
both = json.loads(tr.stdout)
js = '\n'.join(f'/* ==== {f.name} ==== */\n' + both[f.name] for f in js_files)
import base64
js = js.replace('__INCENTIV_LOGO__', 'data:image/png;base64,' + base64.b64encode((src / 'brand' / 'incentiv-donker.png').read_bytes()).decode())
script = "(function () {\n'use strict';\n" + js + "\n})();"
content = (src / 'head.html').read_text() + '<style>\n' + (src / 'style.css').read_text() + '</style>\n' + (src / 'body.html').read_text() + '<script>\n' + script + '\n</script>\n'
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'index.html').write_text(content)
test = ('<!doctype html>\n<html><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
        '<style>body{margin:0}[hidden]{display:none!important}</style>\n' + content + '</head><body></body></html>')
# In het testdocument staat alles in head; browsers verplaatsen body-inhoud vanzelf naar body.
# De taal staat in de tests vast, los van de taal van de testbrowser.
for name, lang in (('test.html', 'nl'), ('test-en.html', 'en')):
    (root / 'dist' / name).write_text(test.replace('<head>', '<head><script>window.DEINING_LANG = "' + lang + '";</script>', 1))
print('built', len(content), 'bytes from', len(js_files), 'js files')

# Mac-app: volledig document met lokale lettertypen (werkt offline), geen artifact-meta.
fonts = """<style>
@font-face{font-family:'Figtree';font-style:normal;font-weight:400;font-display:swap;src:url(fonts/figtree-latin-400-normal.woff2) format('woff2')}
@font-face{font-family:'Figtree';font-style:normal;font-weight:500;font-display:swap;src:url(fonts/figtree-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:'Figtree';font-style:normal;font-weight:600;font-display:swap;src:url(fonts/figtree-latin-600-normal.woff2) format('woff2')}
@font-face{font-family:'Figtree';font-style:normal;font-weight:700;font-display:swap;src:url(fonts/figtree-latin-700-normal.woff2) format('woff2')}
@font-face{font-family:'Newsreader';font-style:normal;font-weight:200 800;font-display:swap;src:url(fonts/newsreader-latin-standard-normal.woff2) format('woff2-variations'),url(fonts/newsreader-latin-standard-normal.woff2) format('woff2')}
</style>
"""
mac_doc = ('<!doctype html>\n<html lang="nl"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width, initial-scale=1">'
           '<meta http-equiv="Content-Security-Policy" content="default-src \'self\' file: data: blob: \'unsafe-inline\'">'
           '<title>Deining</title>\n' + fonts +
           '<style>body{margin:0}[hidden]{display:none!important}img{max-width:100%}</style>\n<style>\n' + (src / 'style.css').read_text() + '</style>\n'
           '</head><body>\n' + (src / 'body.html').read_text() + '<script>\n' + script + '\n</script>\n</body></html>\n')
mac_web = root / 'mac' / 'web'
if mac_web.is_dir():
    (mac_web / 'index.html').write_text(mac_doc)
    print('built mac/web/index.html', len(mac_doc), 'bytes')
