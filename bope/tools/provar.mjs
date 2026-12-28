// Roda o testador de verdade do Play: node tools/provar.mjs <pasta workers/smoke do Play> [pasta do jogo]. Com "taskpolicy -b" na frente, imita um servidor fraco.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const pasta = resolve(process.argv[2]);
const { runSmoke } = await import(pathToFileURL(`${pasta}/src/runner.mjs`));
const { loadConfig } = await import(pathToFileURL(`${pasta}/src/config.mjs`));
const cfg = loadConfig({ PLAY_INTERNAL_KEY: 'x'.repeat(32) });
const inicio = Date.now();
try {
  const r = await runSmoke({ root: resolve(process.argv[3] ?? 'dist/web'), durationMs: 8000, cfg });
  writeFileSync('tools/.cache/fotos/provar.png', Buffer.from(r.screenshot, 'base64'));
  console.log(JSON.stringify({ ok: r.ok, problemas: r.issues, erros: r.pageErrors, console: r.console.errors, ms: r.durationMs, quadros: r.metrics.fps, cpu: r.metrics.cpuPercentAvg, script: r.metrics.scriptSeconds, tela: r.canvasFound, vazia: r.blankCanvas }));
} catch (e) { console.log('FALHOU', e.code, e.message, Date.now() - inicio, 'ms'); }
process.exit(0);
