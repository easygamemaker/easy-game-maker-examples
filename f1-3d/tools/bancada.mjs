// Fotos do modelo do carro em seis ângulos. Uso: node tools/bancada.mjs <saida.png> [perto|longe] [pagina]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [saida, nivel = 'perto', pagina = 'bancada'] = process.argv.slice(2), s = await createServer({ server: { port: 0 }, logLevel: 'error' }); await s.listen();
const n = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width: 1600, height: 1500 } });
p.on('pageerror', (e) => console.log(String(e.stack))); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text()); });
try { await p.goto(`http://localhost:${s.httpServer.address().port}/tools/${pagina}.html?nivel=${nivel}`); await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 30000 }); await p.screenshot({ path: saida }); } finally { await n.close(); await s.close(); }
