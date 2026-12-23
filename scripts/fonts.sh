#!/bin/sh
# Rebuilds src/fonts/archivo-ui.woff2: the letters the interface uses, in the weights and widths it uses.
# Needs Python with fonttools and brotli. Other characters load from the full Archivo files when a page has them.
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
fonttools varLib.instancer node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2 wght=400:780 wdth=100:118 -o "$tmp/a.ttf"
pyftsubset "$tmp/a.ttf" --unicodes=20-7E,A0,A9,B7,D7,2013,2014,2018,2019,201C,201D,2026,2318 \
  --layout-features=kern,liga,tnum,mark,ccmp,locl --no-hinting --flavor=woff2 --output-file=src/fonts/archivo-ui.woff2
rm -r "$tmp"
