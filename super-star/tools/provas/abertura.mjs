/** Abertura: o vídeo anda com o jogo parado, o botão leva à escolha e a escolha leva à partida. node tools/provas/abertura.mjs */
import { chromium } from 'playwright'; setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 80_000).unref();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const abre = async (width, height, extra = {}) => { const p = await nav.newPage({ viewport: { width, height }, ...extra }); p.on('pageerror', (e) => console.log('ERRO', e.message)); await p.goto('http://127.0.0.1:5270/?semente=5'); return p; };
const estado = (p) => p.evaluate(() => { const v = document.getElementById('filme'); return { tela: window.__EGM_GAME__?.probe().partida?.tela, filme: +v.currentTime.toFixed(1), parado: v.paused }; });
try {
  const p = await abre(1280, 720); await p.waitForTimeout(2600); console.log('abertura', await estado(p), 'foco', await p.evaluate(() => document.activeElement.id)); await p.screenshot({ path: 'tools/.cache/ver/ab-0.png' });
  await p.waitForFunction(() => window.pronto); await p.waitForTimeout(3500); await p.screenshot({ path: 'tools/.cache/ver/ab-1.png' }); await p.keyboard.press('Enter'); await p.waitForTimeout(700); console.log('depois do Enter', await estado(p), 'foco', await p.evaluate(() => document.activeElement.id)); await p.screenshot({ path: 'tools/.cache/ver/ab-2.png' });
  await p.locator('#jogar').click(); await p.waitForTimeout(1500); console.log('jogou', await estado(p)); await p.close();
  const c = await abre(390, 844); await c.locator('#entrar').click({ trial: true }); await c.waitForTimeout(1500); await c.screenshot({ path: 'tools/.cache/ver/ab-3.png' }); await c.close();
  const d = await abre(844, 390); await d.waitForTimeout(1500); await d.screenshot({ path: 'tools/.cache/ver/ab-4.png' }); await d.locator('#entrar').click(); await d.locator('#jogar:not([disabled])').waitFor(); console.log('entrou antes de carregar', await estado(d)); await d.close();
  const r = await abre(1280, 720, { reducedMotion: 'reduce' }); await r.waitForTimeout(1200); console.log('menos movimento', await estado(r));
} finally { await nav.close(); }
