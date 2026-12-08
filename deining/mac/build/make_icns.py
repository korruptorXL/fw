#!/usr/bin/env python3
"""Maakt AppIcon.icns uit icon-1024.png (PNG-blokken, zoals iconutil dat doet)."""
import io, struct, pathlib
from PIL import Image
here = pathlib.Path(__file__).resolve().parent
src = Image.open(here / 'icon-1024.png').convert('RGBA')
def png(size):
    im = src if size == 1024 else src.resize((size, size), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, format='PNG', optimize=True); return b.getvalue()
# (type, pixels)
entries = [('icp4', 16), ('ic11', 32), ('icp5', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256),
           ('ic08', 256), ('ic14', 512), ('ic09', 512), ('ic10', 1024)]
cache = {}
chunks = b''
for t, px in entries:
    data = cache.setdefault(px, png(px))
    chunks += t.encode('ascii') + struct.pack('>I', len(data) + 8) + data
icns = b'icns' + struct.pack('>I', len(chunks) + 8) + chunks
(here / 'AppIcon.icns').write_bytes(icns)
src.resize((256, 256), Image.LANCZOS).save(here / 'icon-256.png')
print('AppIcon.icns', len(icns), 'bytes')
