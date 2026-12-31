#!/bin/sh
# Compila e roda as partidas entre robôs. sh tools/provas/robos.sh [partidas] [dificuldade]
npx esbuild tools/provas/robos.ts --bundle --platform=node --format=esm --outfile=tools/.cache/robos.mjs --log-level=error && node tools/.cache/robos.mjs "$@"
