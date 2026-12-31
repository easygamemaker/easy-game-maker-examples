/** Mede a prova dos corpos num iframe de outra origem, na placa integrada. node tools/provas/corpos.mjs "consulta" ["consulta" ...] [--livre] [--foto=arq] */
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const livre = process.argv.includes('--livre'), foto = process.argv.find((a) => a.startsWith('--foto='))?.slice(7), provas = process.argv.slice(2).filter((a) => !a.startsWith('--'));
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 100_000).unref();
let consulta = '';
const srv = createServer((_, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(`<!doctype html><body style="margin:0"><iframe src="http://127.0.0.1:5270/tools/provas/corpos.html?${consulta}" style="border:0;width:1280px;height:720px;display:block"></iframe>`); }).listen(5271);
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', ...(livre ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
try {
  for (const c of provas) {
    consulta = c; const p = await nav.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERRO', String(e).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
    await p.goto('http://localhost:5271/'); const f = p.frames()[1]; await f.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
    console.log(c || '(padrão)', JSON.stringify(await f.evaluate(() => window.medir(5)))); if (foto) await p.screenshot({ path: foto, type: 'jpeg', quality: 85 }); await p.close();
  }
} finally { await nav.close(); srv.close(); }
