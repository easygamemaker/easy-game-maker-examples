/** Grava as falas do narrador e prepara os sons do jogo em public/som. node tools/som/gravar.mjs [falas|sons] */
import { execFile } from 'node:child_process'; import { existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { promisify } from 'node:util';
import { TODAS } from '../../src/som/falas.ts'; import { NARRADORES } from './amostras.mjs'; import { generate, RAW_DIR, readLedger, ROOT, safeError, subscription } from './eleven.mjs';
const roda = promisify(execFile), VOZ = 'b', SAI = join(ROOT, 'public/som'), quais = process.argv[2]; mkdirSync(join(SAI, 'voz'), { recursive: true });
const emGrupos = async (l, n, f) => { for (let i = 0; i < l.length; i += n) await Promise.all(l.slice(i, i + n).map(f)); };
const dura = async (f) => Number((await roda('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).stdout);
const TIRA = 'silenceremove=start_periods=1:start_threshold=-46dB';
if (quais !== 'sons') {
  await emGrupos(TODAS, 5, async ({ id, texto }) => {
    try {
      const r = await generate({ id: `voz-${VOZ}-${id}`, endpoint: `/v1/text-to-speech/${NARRADORES[VOZ][1]}`, body: { text: texto, model_id: 'eleven_v3', language_code: 'pt', voice_settings: { stability: texto.startsWith('[shouting]') ? 0 : 0.5 } }, query: { output_format: 'mp3_44100_128' }, estimate: texto.length });
      await roda('ffmpeg', ['-v', 'error', '-y', '-i', r.file, '-af', `${TIRA},areverse,${TIRA},areverse,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=90:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=7`, '-ac', '1', '-ar', '44100', '-b:a', '64k', join(SAI, 'voz', `${id}.mp3`)]);
    } catch (e) { console.log('FALHOU', id, safeError(e)); }
  });
  const d = {}; for (const { id } of TODAS) { const f = join(SAI, 'voz', `${id}.mp3`); if (existsSync(f)) d[id] = +(await dura(f)).toFixed(2); }
  writeFileSync(join(ROOT, 'src/som/duracoes.json'), `${JSON.stringify(d)}\n`); const s = await subscription(); console.log(Object.keys(d).length, 'falas,', Object.values(d).reduce((a, b) => a + b, 0).toFixed(0), 's; estimado', readLedger().spentCredits, 'livres', s.limit - s.used);
  console.log('fora do comum:', TODAS.filter(({ id, texto }) => { const letras = texto.replace(/\[.*?\]\s*/, '').length; return d[id] < letras / 26 || d[id] > Math.max(3, letras / 7); }).map(({ id }) => `${id} ${d[id]}`).join(', '));
}
if (quais !== 'falas') {
  // Ambientes ganham pontas suaves: o jogo sobrepõe duas cópias, sem emenda audível.
  const LACO = { 'ambiente-1': 12, 'ambiente-2': 12, 'batuque-1': 10, 'batuque-2': 10, 'chuva-1': 6 }, CURTOS = ['chute-1', 'chute-2', 'chute-3', 'passe-1', 'passe-2', 'trave-1', 'trave-2', 'rede-1', 'rede-2', 'luva-1', 'luva-2', 'apito-1', 'apito-2'], MEDIOS = ['gol-1', 'gol-2', 'uuh-1', 'uuh-2', 'vaia-1', 'apitofim-1'];
  const fazer = (n, af, k = '80k') => roda('ffmpeg', ['-v', 'error', '-y', '-i', join(RAW_DIR, `som-${n}.mp3`), '-af', af, '-ar', '44100', '-b:a', k, join(SAI, `${n}.mp3`)]), pico = async (n) => Number(/max_volume: ([-\d.]+)/.exec((await roda('ffmpeg', ['-i', join(RAW_DIR, `som-${n}.mp3`), '-af', 'volumedetect', '-f', 'null', '-'])).stderr)[1]);
  await emGrupos(Object.entries(LACO), 4, ([n, s]) => fazer(n, `loudnorm=I=-20:TP=-2,afade=t=in:d=1.2:curve=qsin,afade=t=out:st=${s - 1.25}:d=1.2:curve=qsin`));
  await emGrupos(CURTOS, 4, async (n) => fazer(n, `${TIRA},volume=${-2 - await pico(n)}dB`)); await emGrupos(MEDIOS, 4, (n) => fazer(n, `${TIRA},loudnorm=I=-17:TP=-1.5,areverse,afade=t=in:d=0.4,areverse`));
}
