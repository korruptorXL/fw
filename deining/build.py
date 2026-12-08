#!/usr/bin/env python3
"""Bouwt dist/index.html (inhoud voor de artifact-wrapper) en dist/test.html (volledig document)."""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
js_files = sorted((src / 'js').glob('*.js'))
js = '\n'.join(f'/* ==== {f.name} ==== */\n' + f.read_text() for f in js_files)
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
(root / 'dist' / 'test.html').write_text(test)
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
