/** As telas do campeonato no celular, deitado e em pé. */
import { chromium } from 'playwright'; import sharp from 'sharp';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 50_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] }), fotos = [];
try {
  for (const [w, h, liga] of [[844, 390, 'europa'], [390, 844, 'nacoes']]) {
    const q = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), foto = async () => fotos.push(await q.screenshot()); q.on('pageerror', (e) => console.log('ERRO', e.message));
    await q.goto('http://127.0.0.1:5270/?semente=5&leve'); await q.locator('#jogar:not([disabled])').waitFor(); await q.evaluate(() => window.jogo.game.engine.stop()); await foto(); await q.locator(`#modos [data-liga=${liga}]`).tap({ timeout: 8000 }); await foto(); await q.locator('#camp-ir').tap({ timeout: 8000 }); await foto();
    console.log(w, 'passa da largura:', await q.evaluate(() => document.querySelector('#campeonato').scrollWidth - innerWidth));
  }
} finally { await nav.close(); }
await sharp({ create: { width: 1500, height: 1180, channels: 3, background: '#555' } }).composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(i < 3 ? 495 : 430, i < 3 ? 230 : 930, { fit: 'inside' }).toBuffer(), left: (i % 3) * 500, top: i < 3 ? 0 : 240 })))).jpeg({ quality: 90 }).toFile('tools/.cache/campeonato-celular.jpg');
