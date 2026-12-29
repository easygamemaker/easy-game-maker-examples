// node tools/prova.mjs <saida.jpg> "clipes=a,b&az=55"
import { chromium } from 'playwright';
const [saida, q = ''] = process.argv.slice(2);
setTimeout(() => process.exit(1), 60_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 1800, height: 1200 } });
  p.on('pageerror', (e) => console.log(String(e))); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  await p.goto('http://127.0.0.1:5262/tools/prova.html?' + q);
  await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.locator('canvas').screenshot({ path: saida, type: 'jpeg', quality: 88 });
  console.log(await p.evaluate(() => window.medidas));
} finally { await nav.close(); }
