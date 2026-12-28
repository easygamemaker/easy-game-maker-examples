// Vistas ortográficas dos modelos, para conferir eixo e pose: node tools/vistas.mjs <saida.jpg>
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [saida = 'tools/.cache/fotos/vistas.jpg'] = process.argv.slice(2);
setTimeout(() => process.exit(1), 60_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage();
  p.on('pageerror', (e) => console.log(String(e)));
  await p.goto('http://127.0.0.1:5260/tools/vistas.html');
  await p.waitForFunction(() => window.foto, null, { timeout: 40_000 });
  writeFileSync(saida, Buffer.from((await p.evaluate(() => window.foto)).split(',')[1], 'base64'));
  console.log(await p.evaluate(() => window.medidas));
} finally { await nav.close(); }
