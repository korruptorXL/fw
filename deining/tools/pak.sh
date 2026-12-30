#!/bin/bash
# Verpakt de app: tools/pak.sh darwin arm64   of   tools/pak.sh win32 x64   (linux x64 kan ook, om te testen)
# Vooraf: python3 build.py, npm ci in mac/, de stemmen in mac/voices en node tools/zinnen.js. Zie README.
# ELECTRON_ZIPS=<map> wijst naar de map met de gedownloade Electron-zips (nodig op Linux).
set -euo pipefail
PLAT=$1; ARCH=$2; BUILD=20
cd "$(dirname "$0")/.."; ROOT=$PWD
VERSION=$(node -p "require('./mac/package.json').version")
SHERPA=sherpa-onnx-$([ "$PLAT" = win32 ] && echo win || echo "$PLAT")-$ARCH
[ -d "mac/node_modules/$SHERPA" ] || { echo "mist mac/node_modules/$SHERPA (npm pack $SHERPA@1.13.8, zie README)"; exit 1; }
S=$(mktemp -d); trap 'rm -rf "$S"' EXIT
mkdir -p "$S/node_modules"
cp mac/main.js mac/preload.js mac/stem.js mac/icon-256.png "$S/"
if [ "$PLAT" = darwin ]; then cp mac/trayTemplate.png mac/trayTemplate@2x.png "$S/"; else cp mac/icon.ico mac/stip.png "$S/"; fi
cp -r mac/web "$S/web"
cp -r mac/node_modules/sherpa-onnx-node "mac/node_modules/$SHERPA" "$S/node_modules/"
python3 -c "import json; j = json.load(open('mac/package.json')); j.pop('devDependencies', None); json.dump(j, open('$S/package.json', 'w'), indent=2, ensure_ascii=False)"
cd mac
ARGS=(--icon="$ROOT/mac/$([ "$PLAT" = darwin ] && echo build/AppIcon.icns || echo icon.ico)")
if [ "$PLAT" = darwin ]; then ARGS+=(--app-bundle-id=nl.deining.app --app-category-type=public.app-category.healthcare-fitness); fi
if [ "$PLAT" = win32 ]; then ARGS+=(--win32metadata.ProductName=Deining --win32metadata.FileDescription=Deining --win32metadata.CompanyName="Incentiv medisch advies"); fi
[ -n "${ELECTRON_ZIPS:-}" ] && ARGS+=(--electron-zip-dir="$ELECTRON_ZIPS")
npx --no-install @electron/packager "$S" Deining --platform="$PLAT" --arch="$ARCH" --electron-version=44.11.6 \
  --app-version="$VERSION" --build-version=$BUILD "${ARGS[@]}" \
  --asar.unpackDir="node_modules/$SHERPA" --no-prune --extra-resource="$ROOT/mac/voices" --overwrite --out="$ROOT/mac/out"
# Op Windows alleen de talen van de app meenemen (scheelt ruimte; Chromium valt terug op en-US)
if [ "$PLAT" = win32 ]; then find "$ROOT/mac/out/Deining-$PLAT-$ARCH/locales" -name "*.pak" ! -name "en-US.pak" ! -name "en-GB.pak" ! -name "nl.pak" -delete; fi
echo "klaar: mac/out/Deining-$PLAT-$ARCH"
