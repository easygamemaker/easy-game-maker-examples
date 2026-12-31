/** Telas e toque: celular deitado, comandos, intervalo, fim. */
import { chromium } from 'playwright'; import sharp from 'sharp';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 70_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [], D = 'http://127.0.0.1:5270/';
try {
  const c = await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), foto = async () => fotos.push(await p.screenshot()); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 400)));
  await p.goto(`${D}?semente=5&segundos=6`); await p.locator('#entrar').click(); await p.locator('#jogar:not([disabled])').waitFor(); await foto(); await p.locator('#ver-comandos').tap(); await foto(); await p.locator('#fechar-comandos').tap(); await p.locator('#jogar').tap(); await p.waitForTimeout(900); await foto();
  const b = await p.locator('#toques .a').boundingBox(); await p.touchscreen.tap(b.x + 20, b.y + 20); await p.waitForTimeout(1200); console.log('toque:', JSON.stringify(await p.evaluate(() => window.jogo.m.eventos.map((e) => e.nome))));
  // Tempos de 6 s: acelera até o intervalo e o fim.
  const ate = (f) => p.evaluate((f) => { window.jogo.m.humano.time = null; const g = window.jogo.game.engine; g.stop(); for (let i = 0; i < 3000 && window.jogo.m.fase !== f; i++) g.step(1 / 60); g.start(); }, f); await ate('intervalo'); await p.locator('#resumo:not([hidden])').waitFor({ timeout: 9000 }); await foto(); await p.locator('#seguir').tap(); await p.waitForTimeout(500); await ate('fim'); await p.locator('#resumo:not([hidden])').waitFor({ timeout: 9000 }); await foto(); await p.locator('#resumo-sair').tap(); console.log('volta ao início:', await p.locator('#inicio').isVisible());
  const v = await nav.newPage({ viewport: { width: 390, height: 844 } }); await v.goto(`${D}?semente=5`); await v.locator('#entrar').click(); await v.locator('#jogar:not([disabled])').waitFor(); fotos.push(await v.screenshot());
} finally { await nav.close(); }
await sharp({ create: { width: 1700, height: 1200, channels: 3, background: '#555' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(i < 5 ? 840 : 400, 390, { fit: 'inside' }).toBuffer(), left: (i % 2) * 850, top: Math.floor(i / 2) * 400 })))).jpeg({ quality: 88 }).toFile('tools/.cache/telas.jpg');
