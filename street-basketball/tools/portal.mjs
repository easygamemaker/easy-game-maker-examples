// Abre o jogo pronto como o Play faz: outra origem, moldura isolada e a política de segurança dele. Precisa de dist/web (npx egm publish --dry-run).
// node tools/portal.mjs [cpu|safari|firefox] [semguarda]   "cpu" imita o servidor do Play, sem placa de vídeo; "semguarda" bloqueia o armazenamento.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
const [APP, JOGO] = [5263, 5264], porCpu = process.argv.includes('cpu'), semGuarda = process.argv.includes('semguarda');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const REGRA = "default-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 85_000).unref();
createServer((q, r) => {
  const f = join('dist/web', normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html')), ha = existsSync(f) && statSync(f).isFile();
  r.writeHead(ha ? 200 : 404, { 'Content-Type': TIPOS[extname(f)] ?? 'application/octet-stream', 'Content-Security-Policy': REGRA, 'X-Content-Type-Options': 'nosniff' });
  r.end(ha ? readFileSync(f) : undefined);
}).listen(JOGO);
createServer((_, r) => {
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end(`<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><iframe src="http://localhost:${JOGO}/" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; fullscreen" style="border:0;width:100vw;height:100vh;display:block"></iframe>`);
}).listen(APP);
const outro = { safari: webkit, firefox }[process.argv.find((a) => a === 'safari' || a === 'firefox')];
const nav = outro ? await outro.launch({ executablePath: process.env.MOTOR || undefined }) : await chromium.launch(porCpu ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] } : { channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const p = await nav.newPage({ viewport: { width: 1300, height: 700 } }), erros = [];
p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300))); p.on('pageerror', (e) => erros.push(e.message)); p.on('response', (r) => r.status() >= 400 && erros.push(`${r.status()} ${r.url()}`));
if (semGuarda) await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError'); } }));
const t0 = Date.now(), seg = () => (Date.now() - t0) / 1000;
await p.goto(`http://localhost:${APP}/`);
const m = p.frameLocator('iframe');
await m.locator('#ir-campeonato').click(); await m.locator('#escolhi').click();
await m.locator('#jogar:not([disabled])').waitFor({ timeout: 60_000 });
const pronto = seg(); await m.locator('#jogar').click(); await p.waitForTimeout(3000);
// No Safari, a própria foto injeta um estilo que a política recusa: só valem os erros de antes dela e os de depois que não sejam esse.
const doJogo = erros.length;
await p.screenshot({ path: `tools/.cache/fotos/portal-${process.argv[2] ?? 'chrome'}.jpg`, type: 'jpeg' });
const quadros = await p.frames()[1].evaluate(() => new Promise((ok) => { let n = 0; const fim = performance.now() + 3000, f = () => { n++; if (performance.now() < fim) requestAnimationFrame(f); else ok(n / 3); }; requestAnimationFrame(f); }));
if (outro === webkit) erros.splice(0, erros.length, ...erros.filter((e, i) => i < doJogo || !e.startsWith('Refused to apply a stylesheet')));
const s = await p.frames()[1].evaluate(() => window.__EGM_GAME__.probe().partida);
console.log(JSON.stringify({ porCpu, semGuarda, pronto, motor: process.argv[2] ?? 'chrome', quadros: Math.round(quadros * 10) / 10, tela: s.tela, leve: s.leve, placa: s.placa, erros }));
await nav.close(); process.exit(erros.length || s.tela !== 'jogo' ? 1 : 0);
