// Fotografa de perto sempre o mesmo lance, para comparar a aparência. node tools/perto.mjs <prefixo> <quadra> <dupla> [segundos] [opções do endereço]
import { chromium } from 'playwright';
const [prefixo, quadra = 'orla', dupla = 'mare', seg = '6', extra = ''] = process.argv.slice(2);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 80_000).unref();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
try {
  const p = await nav.newPage({ viewport: { width: 900, height: 900 } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('THREE.Clock') && console.log(m.type(), m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('ERRO', String(e)));
  await p.goto(`http://127.0.0.1:5262/index.html?robo&quadra=${quadra}&dupla=${dupla}&semente=3&${extra}`); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 });
  await p.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }' });
  await p.evaluate(async (seg) => {
    const { game } = window.jogo; window.jogo.comecar(); game.engine.stop(); window.mira = null;
    game.engine.onLateUpdate(() => { const m = window.mira; if (!m) return; const o = window.jogo.vivos[m.i].corpo, c = game.camera, a = o.rotation.y + m.giro; c.fov = 28; c.updateProjectionMatrix(); c.position.set(o.position.x + Math.sin(a) * m.longe, m.y + 0.1, o.position.z + Math.cos(a) * m.longe); c.lookAt(o.position.x, m.y, o.position.z); });
    for (let t = 0; t < seg * 60; t++) { game.engine.step(1 / 60); if (t % 20 === 0) await new Promise((r) => requestAnimationFrame(r)); }
  }, +seg);
  for (const [nome, mira] of Object.entries({ a: { i: 0, y: 1.45, longe: 2.1, giro: 0.5 }, b: { i: 1, y: 1.45, longe: 2.1, giro: 0.5 }, c: { i: 2, y: 1.1, longe: 4.4, giro: -0.6 }, d: { i: 3, y: 1.1, longe: 4.4, giro: 2.6 } })) {
    await p.evaluate(async (m) => { window.mira = m; for (let i = 0; i < 2; i++) { window.jogo.game.engine.step(0.0001); await new Promise((r) => requestAnimationFrame(r)); } }, mira);
    await p.screenshot({ path: `${prefixo}-${nome}.jpg`, type: 'jpeg', quality: 90 });
  }
} finally { await nav.close(); }
