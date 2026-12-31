import { chromium } from 'playwright';
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const p = await nav.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 600))); p.on('console', (m) => console.log(m.type(), m.text().slice(0, 500))); p.on('requestfailed', (r) => console.log('falhou', r.url())); p.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url()));
await p.goto('http://127.0.0.1:5270/' + (process.argv[2] ?? '?robo&semente=5')); const t = Date.now(); await p.waitForFunction(() => window.pronto || !document.getElementById('falha').hidden, null, { timeout: 25000 }).catch(() => console.log('sem resposta'));
console.log(Date.now() - t, await p.evaluate(() => [window.pronto, document.getElementById('falha').textContent])); await nav.close();
