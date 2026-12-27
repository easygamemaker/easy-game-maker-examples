// Runs the pilot of tools/pilot.js in a real browser. Usage: node tools/playthrough.mjs
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(new URL('../../../easy-game-maker/package.json', import.meta.url))('playwright');
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => problems.push(e.message));
await page.goto(server.resolvedUrls.local[0] + "#sala1");
await page.waitForFunction(() => window.__app?.scenes.current?.world, null, { timeout: 15000 });
await page.addScriptTag({ path: 'tools/capture.js' });
await page.addScriptTag({ path: 'tools/pilot.js' });
const result = await page.evaluate(() => window.__blade());
await page.screenshot({ path: 'art-src/qa/shots/blade-end.png' });
console.log(JSON.stringify({ ...result, problems }));
await browser.close();
await server.close();
process.exit(result.status === 'won' && problems.length === 0 ? 0 : 1);
