// Joga com teclado e toque de verdade e confere cada comando. node tools/jogar.mjs [teclado|toque]
import { chromium } from 'playwright';
const modo = process.argv[2] ?? 'teclado', toque = modo === 'toque';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 75_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
const falhas = [], conta = (nome, ok, extra = '') => { console.log(ok ? 'ok   ' : 'FALHA', nome, extra); if (!ok) falhas.push(nome); };
try {
  const ctx = await nav.newContext(toque ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); p.on('pageerror', (e) => conta('erro na página', false, String(e)));
  await p.goto('http://127.0.0.1:5262/index.html?direto&treino&semente=4');
  await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  await p.evaluate(() => window.jogo.comecar());
  const ver = () => p.evaluate(() => { const P = window.jogo.partida, a = P.atletas[0]; return { x: a.x, z: a.z, g: a.gesto?.tipo ?? null, nome: a.gesto?.nome ?? null, dono: P.bola.dono, modo: P.bola.modo, placar: [...P.placar], camera: window.jogo.camera.modo, q: a.mira.qualidade, tent: a.tentativas, folego: a.folego }; });
  const pausa = (ms) => p.waitForTimeout(ms), volta = async () => { await p.evaluate(() => { const P = window.jogo.partida, a = P.atletas[0]; a.gesto = null; a.x = 2; a.z = 0; a.vx = a.vz = 0; P.reserva = null; P.dar(a); }); await pausa(250); };
  if (!toque) {
    const k = p.keyboard;
    if ((await ver()).camera !== 'lateral') { await k.press('c'); await pausa(700); }
    for (const [t, eixo, sinal] of [['d', 'x', 1], ['a', 'x', -1], ['w', 'z', -1], ['s', 'z', 1]]) { await volta(); const a = await ver(); await k.down(t); await pausa(400); await k.up(t); const b = await ver(); conta(`lateral ${t}`, (b[eixo] - a[eixo]) * sinal > 0.4, (b[eixo] - a[eixo]).toFixed(2)); }
    const ms = await p.evaluate(() => new Promise((r) => { const P = window.jogo.partida, a = P.atletas[0]; a.vx = a.vz = 0; const t = performance.now(), x = a.x; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true })); const f = () => (Math.abs(a.x - x) > 0.005 || performance.now() - t > 1000 ? (window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true })), r(performance.now() - t)) : requestAnimationFrame(f)); f(); }));
    conta('resposta até 100 ms', ms <= 100, ms.toFixed(0) + ' ms');
    await k.press('c'); await pausa(900); conta('trocar câmera', (await ver()).camera === 'atras');
    await volta(); await pausa(700); { const a = await ver(); await k.down('w'); await pausa(500); await k.up('w'); const b = await ver(); conta('atrás: W vai para a cesta', b.x - a.x > 0.5, (b.x - a.x).toFixed(2)); }
    await volta(); await k.down('j'); await pausa(430); await k.up('j'); await pausa(60); { const b = await ver(); conta('arremesso', b.g === 'arremesso' && b.q !== null, `qualidade ${b.q}`); }
    await pausa(3000); await volta(); await p.evaluate(() => { const a = window.jogo.partida.atletas[0]; a.x = 6.4; a.folego = 1; }); await k.down('Shift'); await k.down('d'); await k.down('w'); await pausa(120); await k.down('j'); await pausa(200); { const b = await ver(); conta('enterrada', b.g === 'enterrada', String(b.nome)); } for (const t of ['j', 'w', 'd', 'Shift']) await k.up(t);
    await pausa(3500); await volta(); await k.press('k', { delay: 60 }); await pausa(80); { const b = await ver(); conta('passe', b.g === 'passe' || b.dono !== 0, String(b.g)); }
    await pausa(1500); await volta(); await k.press('l', { delay: 60 }); await pausa(60); conta('drible de efeito', (await ver()).g === 'drible');
  } else {
    conta('botões de toque à vista', await p.locator('#toques').isVisible());
    const cdp = await ctx.newCDPSession(p), dedo = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await volta(); const a = await ver();
    await dedo('touchStart', [{ x: 90, y: 640, id: 1 }]); await dedo('touchMove', [{ x: 90, y: 560, id: 1 }]); await pausa(600);
    const b = await ver(); conta('direcional: para cima anda para a cesta', b.x - a.x > 0.5, (b.x - a.x).toFixed(2));
    const j = await p.locator('[data-tecla=KeyJ]').boundingBox(), alvo = { x: j.x + j.width / 2, y: j.y + j.height / 2, id: 2 };
    await dedo('touchStart', [{ x: 90, y: 560, id: 1 }, alvo]); await pausa(350); const c = await ver(); conta('arremessar com o dedo no direcional', c.tent > a.tent, String(c.g));
    await dedo('touchEnd', []); await pausa(3500); await volta(); await p.locator('[data-tecla=KeyK]').tap(); await pausa(100); const d = await ver(); conta('passar', d.g === 'passe' || d.dono !== 0, String(d.g));
    await p.locator('#camera').tap(); await pausa(300); conta('câmera pelo botão', (await ver()).camera === 'lateral');
    conta('sem rolagem lateral', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await p.screenshot({ path: `tools/.cache/fotos/jogar-${modo}.jpg`, type: 'jpeg', quality: 80 });
} finally { await nav.close(); }
console.log(falhas.length ? `${falhas.length} falha(s)` : 'tudo certo'); process.exit(falhas.length ? 1 : 0);
