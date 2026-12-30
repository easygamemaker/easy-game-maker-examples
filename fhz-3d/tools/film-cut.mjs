// Puts the two films of the last stage together, light enough to live in the game. Usage: node tools/film-cut.mjs [antidoto|final]
import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ROOT } from './fal.mjs';
import { caption } from './lib/caption.mjs';

const run = promisify(execFile);
const DIR = join(ROOT, 'art-src', 'trailer');
const OUT = join(ROOT, 'public', 'video');
const [FPS, FADE] = [24, 0.6];

/** shots: [clip, seconds, captions as [from, to, words]]. The clips keep their own sound. `quiet` is when somebody speaks. */
const FILMS = {
  antidoto: {
    music: 'filme_antidoto', volume: 0.7,
    shots: [
      ['c-encontro', 7.4, [[1.5, 3.3, 'Ainda há esperança.'], [3.35, 5.6, 'Eu criei um antídoto!']]],
      ['c-mapa', 6.6, [[2.3, 3.95, 'Um único botão liga tudo.'], [4, 6.3, 'Ele fica dentro da fábrica, no meio da floresta.']]],
      ['c-aviao', 4.2], ['c-avista', 4.9], ['c-salto', 3.4],
      ['c-canhao', 5.9, [[0.4, 1.4, 'Fogo!']]],
    ],
  },
  final: { music: 'filme_final', volume: 0.8, shots: [['f-botao', 3.9], ['f-onda', 5.9], ['f-cidade', 4.9], ['f-festa-time', 7.9]] },
};

async function build(name) {
  const { music, volume, shots } = FILMS[name];
  const work = join(DIR, 'corte', name);
  mkdirSync(work, { recursive: true });
  const starts = shots.reduce((list, [, s]) => [...list, list.at(-1) + s], [0]);
  const total = starts.at(-1);
  const words = shots.flatMap(([, , lines = []], i) => lines.map(([from, to, text]) => ({ from: starts[i] + from, to: starts[i] + to, text })));
  const pictures = await Promise.all(words.map(async (w, i) => { const path = join(work, `${i}.png`); await caption(w.text, false, path); return path; }));
  const n = shots.length;
  const quiet = words.map((w) => `between(t,${w.from.toFixed(2)},${w.to.toFixed(2)})`).join('+') || '0';
  const graph = [
    ...shots.map(([, s], i) => `[${i}:v]trim=duration=${s},setpts=PTS-STARTPTS,fps=${FPS},scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,setsar=1[p${i}];[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=duration=${s},asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st=${s - 0.1}:d=0.1[s${i}]`),
    `${shots.map((_, i) => `[p${i}][s${i}]`).join('')}concat=n=${n}:v=1:a=1[v0][talk]`,
    ...pictures.map((_, i) => `[${n + 1 + i}:v]scale=1280:720[c${i}];[v${i}][c${i}]overlay=enable='between(t,${words[i].from},${words[i].to})'[v${i + 1}]`),
    `[v${pictures.length}]fade=t=in:d=0.3,fade=t=out:st=${total - FADE}:d=${FADE}[v]`,
    `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=${total},volume=${volume},volume='if(${quiet},0.4,1)':eval=frame[m]`,
    `[talk][m]amix=inputs=2:normalize=0,alimiter=limit=0.89,loudnorm=I=-16:TP=-3:LRA=11,aresample=48000,afade=t=out:st=${total - 1.4}:d=1.4[a]`,
  ].join(';');
  await run('ffmpeg', ['-v', 'error', '-y', ...shots.flatMap(([file]) => ['-i', join(DIR, `${file}.mp4`)]), '-i', join(DIR, 'audio', `${music}.mp3`), ...pictures.flatMap((p) => ['-i', p]),
    '-filter_complex', graph, '-map', '[v]', '-map', '[a]', '-t', String(total), '-c:v', 'libx264', '-preset', 'medium', '-crf', '27', '-maxrate', '1500k', '-bufsize', '3000k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', join(OUT, `${name}.mp4`)]);
  console.log(`${name}: ${total.toFixed(1)} s`);
}

mkdirSync(OUT, { recursive: true });
await Promise.all((process.argv[2] ? [process.argv[2]] : Object.keys(FILMS)).map(build));
