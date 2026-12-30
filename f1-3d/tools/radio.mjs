// Falas do engenheiro no rádio. Uso: node tools/radio.mjs [voz] [falas]. O original fica em art-src/audio-raw; o tratado, em public/som/radio (voz escolhida) ou docs/amostras (as outras).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { FALAS } from '../src/regras/falas.ts';
import { ROOT, generate, readLedger, safeError } from './lib/eleven.mjs';
const VOZES = { a: 'cjVigY5qzO86Huf0OWal', b: 'iP95p4xoKVk53GoZ742B' }, ESCOLHIDA = 'a';
const [voz = 'a', quais] = process.argv.slice(2), lista = Object.entries(FALAS).filter(([n]) => !quais || quais.split(',').includes(n)), saida = voz === ESCOLHIDA ? join(ROOT, 'public/som/radio') : join(ROOT, 'docs/amostras/radio'); mkdirSync(saida, { recursive: true });
for (let i = 0; i < lista.length; i += 3) await Promise.all(lista.slice(i, i + 3).map(async ([n, text]) => {
  try {
    const r = await generate({ id: `radio-${voz}-${n}`, endpoint: `/v1/text-to-speech/${VOZES[voz]}`, body: { text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.38, similarity_boost: 0.8, style: 0.4, speed: 1.08 } }, query: { output_format: 'mp3_44100_128' }, estimate: text.length });
    // Tira o silêncio, estreita a faixa, satura e põe o estalo e o chiado do canal aberto.
    const corta = 'silenceremove=start_periods=1:start_threshold=-42dB', filtro = `[0:a]aresample=44100,aformat=channel_layouts=mono,${corta},areverse,${corta},areverse,highpass=f=420:p=2,highpass=f=300,lowpass=f=3100:p=2,acompressor=threshold=-26dB:ratio=8:attack=3:release=60:makeup=8,volume=2.2,asoftclip=type=tanh,adelay=130,apad=pad_dur=0.16[v];[1:a]highpass=f=900,lowpass=f=3600,volume=0.05[r];[2:a]lowpass=f=2600,highpass=f=500,volume=0.5,afade=t=out:st=0.015:d=0.045[c];[v][r]amix=inputs=2:duration=first:normalize=0[m];[m][c]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-17:TP=-1.5:LRA=7,aresample=44100`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', r.file, '-f', 'lavfi', '-i', 'anoisesrc=r=44100:c=pink:a=0.8:d=12', '-f', 'lavfi', '-i', 'anoisesrc=r=44100:c=white:a=0.9:d=0.06', '-filter_complex', filtro, '-ac', '1', '-b:a', '64k', join(saida, `${n}.mp3`)]);
    console.log(n, r.cached ? 'cache' : `${r.credits} créditos`, execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(saida, `${n}.mp3`)]).toString().trim(), 's');
  } catch (e) { console.log('FALHOU', n, safeError(e)); } }));
console.log('estimado até agora', readLedger().spentCredits);
