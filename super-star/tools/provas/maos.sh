#!/bin/sh
# Compila e roda o jogador simulado. sh tools/provas/maos.sh [partidas]
npx esbuild tools/provas/maos.ts --bundle --platform=node --format=esm --outfile=tools/.cache/maos.mjs --log-level=error && node tools/.cache/maos.mjs "$@"
