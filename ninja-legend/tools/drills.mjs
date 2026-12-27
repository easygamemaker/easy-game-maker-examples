// Films and checks every move headless. Usage: node tools/drills.mjs [name,name]. Two pages share the list.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const NAMES = 'correr,rolar,golpe_cima,vigia,bruto,atirador,escudo,escudo_costas,rebater,dardo,bombinha,esconder,carregar,gancho,foco,porta,laser,parede,morte'.split(',');
const names = process.argv[2]?.split(',') ?? NAMES;
const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const problems = [];
const half = Math.ceil(names.length / 2);
const parts = await Promise.all([names.slice(0, half), names.slice(half)].filter((n) => n.length).map(async (list, i) => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + "#sala1");
  await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
  for (const f of ['capture', 'pilot', 'drill']) await page.addScriptTag({ path: `tools/${f}.js` });
  const { results, image } = await page.evaluate(async (l) => {
    const r = await window.__drill(l);
    return { results: r.results, image: r.board.toDataURL('image/jpeg', 0.9) };
  }, list);
  writeFileSync(`art-src/qa/drill-${i + 1}.jpg`, Buffer.from(image.split(',')[1], 'base64'));
  await browser.close();
  return results;
}));
const results = parts.flat();
for (const r of results) console.log(r.ok ? 'ok  ' : 'FAIL', r.name, r.note);
if (problems.length) console.log('problems', problems);
await server.close();
process.exit(results.every((r) => r.ok) && problems.length === 0 ? 0 : 1);
