#!/bin/sh
npx esbuild tools/provas/mapa.ts --bundle --platform=node --format=esm --outfile=tools/.cache/mapa.mjs --log-level=error && node tools/.cache/mapa.mjs tools/.cache/mapa.svg "$@" && node -e 'import("sharp").then(s=>s.default("tools/.cache/mapa.svg").png().toFile("tools/.cache/mapa.png"))'
