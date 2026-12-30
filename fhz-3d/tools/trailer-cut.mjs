// Puts the trailer together: shots, captions, narration, music. Usage: node tools/trailer-cut.mjs <out.mp4>
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { ROOT } from './fal.mjs';
import { H, W, caption } from './lib/caption.mjs';
import { keyFile } from './lib/key.mjs';

const run = promisify(execFile);
const DIR = join(ROOT, 'art-src', 'trailer');
const WORK = join(DIR, 'corte');
const FPS = 24;
/** The game is filmed at 30 frames and shown at 24: every picture is used and it gains a little weight. */
const SLOW = 30 / FPS;
mkdirSync(WORK, { recursive: true });

const film = (name, seconds, extra = {}) => ({ file: `${name}.mp4`, seconds, volume: 0.8, ...extra });
const game = (name, from, seconds, extra = {}) => ({ file: `jogo/${name}.mp4`, from, seconds, game: name, ...extra });
/** In order. `captions` are [from, to, words, big?], in seconds of the shot. */
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'tools', 'trailer-shots.json'), 'utf8')).map((s) => (s.game ? game(s.game, s.from, s.seconds, s) : film(s.film ?? 'fim', s.seconds, s)));

/** The last picture: the cover with the title. */
async function ending(path) {
  const { data } = await keyFile(join(ROOT, 'art-src', 'raw', 'logo.png'), 'magenta');
  const logo = await sharp(data).trim({ background: '#00000000', threshold: 10 }).resize({ height: 600 }).png().toBuffer({ resolveWithObject: true });
  await sharp(join(ROOT, 'art-src', 'raw', 'capa-inicio.png')).resize({ width: W, height: H, fit: 'cover' }).composite([{ input: logo.data, left: Math.round(1290 - logo.info.width / 2), top: 20 }]).png().toFile(path);
}

async function cut(shot, i) {
  const out = join(WORK, `${String(i).padStart(2, '0')}.mp4`);
  const pictures = await Promise.all((shot.captions ?? []).map(async ([, , words, big], k) => { const p = join(WORK, `${i}-${k}.png`); await caption(words, big, p); return p; }));
  const still = shot.end ? join(WORK, 'fim.png') : null;
  if (still) await ending(still);
  const source = still ? ['-loop', '1', '-framerate', String(FPS), '-i', still] : ['-i', join(DIR, shot.file)];
  const frames = Math.round(shot.seconds * FPS);
  const base = still ? `zoompan=z='1+0.0004*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${W}x${H}:fps=${FPS},fade=t=in:d=0.4,fade=t=out:st=${shot.seconds - 0.8}:d=0.8`
    : `${shot.game ? `trim=start=${shot.from},setpts=${SLOW}*(PTS-STARTPTS),` : `trim=start=${shot.from ?? 0},setpts=PTS-STARTPTS,`}fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
  let graph = `[0:v]${base},setsar=1[v0]`;
  (shot.captions ?? []).forEach(([from, to], k) => { graph += `;[v${k}][${k + 1}:v]overlay=enable='between(t,${from},${to})'[v${k + 1}]`; });
  await run('ffmpeg', ['-v', 'error', '-y', ...source, ...pictures.flatMap((p) => ['-i', p]), '-filter_complex', graph, '-map', `[v${pictures.length}]`, '-frames:v', String(frames), '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', out]);
  return out;
}

const starts = SHOTS.reduce((list, s) => [...list, list.at(-1) + Math.round(s.seconds * FPS) / FPS], [0]);
const files = [];
// Three at a time: enough to be quick without taking the computer.
for (let i = 0; i < SHOTS.length; i += 3) files.push(...await Promise.all(SHOTS.slice(i, i + 3).map((s, k) => cut(s, i + k))));
writeFileSync(join(WORK, 'lista.txt'), files.map((f) => `file '${f}'`).join('\n'));

const SOUND = { launch: [['soltar', 0.7]], power: [['poder', 0.8]], burst: [['estouro', 0.9]], kill: [['pancada', 0.9], ['zumbi_ai', 0.7]], hit: [['pancada', 0.9]], blast: [['explosao', 0.8]], lastBlow: [['golpe', 0.9]] };
const effect = (n) => join(ROOT, 'public', 'audio', `${n}.mp3`);
const tracks = [];
const at = (id) => { const i = SHOTS.findIndex((s) => (s.game ?? s.film ?? 'fim') === id); if (i < 0) throw new Error(`no shot called ${id}`); return starts[i]; };
SHOTS.forEach((s, i) => {
  if (s.end) return;
  if (!s.game) { tracks.push({ file: join(DIR, s.file), at: starts[i], from: s.from ?? 0, length: s.seconds, volume: s.volume }); return; }
  for (const [t, type] of JSON.parse(readFileSync(join(DIR, 'jogo', `${s.game}.json`), 'utf8'))) {
    const when = (t - s.from) * SLOW;
    if (when >= 0 && when < s.seconds) for (const [name, v] of SOUND[type] ?? []) tracks.push({ file: effect(name === 'poder' && s.game === 'melancia' ? 'cuspe' : name), at: starts[i] + when, volume: v });
  }
});
const voices = [['fala_1', at('t-donos') + 0.4, 8.2], ['fala_2', at('t-fila') + 0.8, 3.4], ['fala_3', at('t-beco') + 0.2, 6]];
for (const [name, t] of voices) tracks.push({ file: join(DIR, 'audio', `${name}.mp3`), at: t, volume: 1.5, voice: true });
const speech = [...voices.map(([, t, d]) => [t, t + d]), [at('trailer-tv'), at('t-avo')], [at('t-fabrica') + 0.3, at('t-fabrica') + 4]];
const quiet = speech.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join('+');
const total = starts.at(-1);
const music = (file, from, to, volume) => ({ file, at: from, length: to - from, volume, music: true });
tracks.push(
  music(join(DIR, 'audio', 'trailer_festa.mp3'), at('t-avo') - 0.6, at('t-fabrica') + 5, 0.75),
  music(join(DIR, 'audio', 'trailer_medo.mp3'), at('t-fabrica') + 4.4, at('t-caos'), 0.8),
  music(join(DIR, 'audio', 'trailer_caos.mp3'), at('t-caos'), at('trailer-soco'), 0.85),
  music(effect('musica_titulo'), at('t-heroi') + 2.6, total, 0.85),
);
const inputs = tracks.flatMap((t) => ['-i', t.file]);
const chains = tracks.map((t, i) => {
  const parts = ['aresample=48000', 'aformat=channel_layouts=stereo'];
  if (t.length) parts.push(`atrim=start=${t.from ?? 0}:duration=${t.length}`, 'asetpts=PTS-STARTPTS', `afade=t=in:d=${t.music ? 0.5 : 0.04}`, `afade=t=out:st=${Math.max(0, t.length - (t.music ? 0.7 : 0.08))}:d=${t.music ? 0.7 : 0.08}`);
  parts.push(`volume=${t.volume}`, `adelay=${Math.round(t.at * 1000)}:all=1`);
  if (t.music) parts.push(`volume='if(${quiet},0.4,1)':eval=frame`);
  return `[${i + 1}:a]${parts.join(',')}[a${i}]`;
});
const out = process.argv[2];
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'lista.txt'), ...inputs,
  '-filter_complex', `${chains.join(';')};${tracks.map((_, i) => `[a${i}]`).join('')}amix=inputs=${tracks.length}:normalize=0:duration=longest,atrim=duration=${total},alimiter=limit=0.89,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
if (!existsSync(out)) throw new Error('nothing was written');
console.log(`${total.toFixed(1)} s, ${tracks.length} sounds: ${SHOTS.map((s, i) => `${s.game ?? s.film ?? 'fim'}@${starts[i].toFixed(1)}`).join(' ')}`);
