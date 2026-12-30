// Adds the sounds of the game to a film made by film-game.mjs, at the second of each event. Usage: node tools/score-film.mjs <film.mp4> <log> <out.mp4>
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [film, log, out] = process.argv.slice(2);
const text = readFileSync(log, 'utf8');
const events = JSON.parse(text.slice(text.indexOf('[['), text.indexOf(' errors')));
const CUES = {
  launch: [['soltar', 0.8]], burst: [['estouro', 0.9]], kill: [['pancada', 1], ['zumbi_ai', 0.8], ['derreter', 0.8, 2.9]], hit: [['pancada', 1], ['zumbi_ai', 0.8]],
  bounce: [['quique', 0.7]], power: [['poder', 0.9]], load: [['carregar', 0.7]], lastBlow: [['golpe', 1]], won: [['vitoria', 1], ['estrela', 1, 0.7], ['estrela', 1, 1.1], ['estrela', 1, 1.5]], lost: [['derrota', 1]],
};
const TITLE = 200 / 60; // when the robot presses play
const PULL = 0.8; // seconds of pull before each launch
const STAR_COUNT = Number(process.env.STARS ?? 3);
const cues = [[TITLE, 'ui_ok', 1], [TITLE + 1.6, 'pronto', 0.9], [TITLE + 3.4, 'ja', 0.9], [TITLE + 2.4, 'zumbi_1', 0.45], ...events.flatMap(([t, type]) => [
  ...(CUES[type] ?? []).filter((_, i) => type !== 'won' || i <= STAR_COUNT).map(([name, v, late = 0]) => [t + late, name, v]), ...(type === 'launch' ? [[t - PULL, 'puxar', 0.7]] : []),
])];
const at = (type) => events.find(([, e]) => e === type)?.[0] ?? 1e4;
const [blow, back, end] = [at('lastBlow'), at('lastBlow') + 2.2, Math.min(at('won'), at('lost'))];
const music = 0.6;
const stereo = 'aresample=48000,aformat=channel_layouts=stereo';
const inputs = cues.flatMap(([, name]) => ['-i', `public/audio/${name}.mp3`]);
const chains = cues.map(([t, , v], i) => `[${i + 3}:a]${stereo},volume=${v},adelay=${Math.round(t * 1000)}:all=1[c${i}]`);
const graph = [
  `[1:a]${stereo},volume=${music},atrim=0:${TITLE + 0.8},afade=t=out:st=${TITLE}:d=0.8[m1]`,
  `[2:a]${stereo},adelay=${Math.round(TITLE * 1000)}:all=1,volume='${music}*if(between(t,${blow},${back})+gte(t,${end}),0.12,1)':eval=frame[m2]`,
  ...chains, `[m1][m2]${cues.map((_, i) => `[c${i}]`).join('')}amix=inputs=${cues.length + 2}:normalize=0:duration=longest,alimiter=limit=0.9[a]`,
].join(';');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-i', 'public/audio/musica_titulo.mp3', '-stream_loop', '-1', '-i', 'public/audio/musica_italia.mp3', ...inputs, '-filter_complex', graph, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '21', '-preset', 'fast', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(`${out}: ${cues.length} sounds`);
