// Abre o jogo pronto como o Play faz: outra origem, moldura isolada e a política de segurança dele.
// node tools/portal.mjs [cpu]   TURNO=1..3   Precisa de dist/web (npx egm publish --dry-run). "cpu" imita o servidor do Play, sem placa de vídeo.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';
const [APP, JOGO] = [5261, 5262];
const porCpu = process.argv.includes('cpu');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary' };
const REGRA = "default-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 80_000).unref();
createServer((q, r) => {
  const f = join('dist/web', normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
  const ha = existsSync(f) && statSync(f).isFile();
  r.writeHead(ha ? 200 : 404, { 'Content-Type': TIPOS[extname(f)] ?? 'application/octet-stream', 'Content-Security-Policy': REGRA, 'X-Content-Type-Options': 'nosniff' });
  r.end(ha ? readFileSync(f) : undefined);
}).listen(JOGO);
createServer((_, r) => {
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end(`<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><iframe src="http://localhost:${JOGO}/" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; fullscreen" style="border:0;width:100vw;height:100vh;display:block"></iframe>`);
}).listen(APP);
const nav = await chromium.launch(porCpu ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] } : { channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu', '--mute-audio'] });
const p = await nav.newPage({ viewport: { width: 1300, height: 700 } });
const erros = [];
p.on('console', (m) => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
p.on('pageerror', (e) => erros.push(e.message));
p.on('response', (r) => r.status() >= 400 && erros.push(`${r.status()} ${r.url()}`));
const t0 = Date.now();
const seg = () => (Date.now() - t0) / 1000;
await p.goto(`http://localhost:${APP}/`);
const moldura = p.frameLocator('iframe');
await moldura.locator('canvas').waitFor();
const canvas = seg();
await p.waitForFunction(() => true);
await moldura.locator('#entrar:not([disabled])').waitFor({ timeout: 60_000 });
const pronto = seg();
await p.screenshot({ path: 'tools/.cache/fotos/portal-1.jpg', type: 'jpeg' });
await p.frames()[1].evaluate((n) => window.__ENSAIO__.mudarTurno(n), Number(process.env.TURNO ?? 1) - 1);
await moldura.locator('#entrar').click();
await p.waitForTimeout(2500);
await p.screenshot({ path: 'tools/.cache/fotos/portal-2.jpg', type: 'jpeg' });
const quadros = await p.frames()[1].evaluate(() => new Promise((ok) => { let n = 0; const fim = performance.now() + 3000; const f = () => { n++; if (performance.now() < fim) requestAnimationFrame(f); else ok(n / 3); }; requestAnimationFrame(f); }));
console.log(JSON.stringify({ porCpu, canvas, pronto, quadros: Math.round(quadros * 10) / 10, erros }));
await nav.close();
process.exit(erros.length ? 1 : 0);
