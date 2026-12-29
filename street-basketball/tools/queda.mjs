// Derruba a placa de vídeo de propósito e confere o aviso. node tools/queda.mjs
import { chromium } from 'playwright';
setTimeout(() => process.exit(1), 60_000).unref();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const p = await nav.newPage({ viewport: { width: 640, height: 360 } }), erros = []; p.on('pageerror', (e) => erros.push(String(e)));
await p.goto('http://127.0.0.1:5262/index.html?direto&treino'); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
await p.evaluate(() => window.jogo.comecar()); await p.waitForTimeout(500);
await p.evaluate(() => window.jogo.game.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForTimeout(600);
const ok = await p.locator('#falha').isVisible() && await p.locator('#inicio').isVisible(); console.log(ok && !erros.length ? 'tudo certo' : 'FALHA', await p.textContent('#falha'), erros.join()); await nav.close(); process.exit(ok ? 0 : 1);
