// Troca de quadra e de dupla pelos botões e confere que a memória da placa não cresce. node tools/trocar.mjs
import { chromium } from 'playwright';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 75_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
let falhas = 0; const conta = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, x); if (!ok) falhas++; };
try {
  const p = await nav.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', (e) => conta('erro na página', false, String(e))); p.on('console', (m) => m.type() === 'error' && conta('console', false, m.text().slice(0, 200)));
  await p.goto('http://127.0.0.1:5262/index.html');
  const pronto = () => p.waitForFunction(() => !document.querySelector('#jogar').disabled, null, { timeout: 40_000 });
  const ver = async () => { await p.waitForTimeout(400); return p.evaluate(() => ({ ...window.jogo.game.renderer.info.memory, ...window.__EGM_GAME__.probe().partida })); };
  const escolher = async (q, d) => { await p.click('#ir-treino'); await p.click(`[data-id=${q}]`); await p.click(`[data-id=${d}]`); await p.click('#escolhi'); };
  const ir = async (q, d) => { const t = Date.now(); await escolher(q, d); await pronto(); await p.click('#confronto [data-voltar]'); const v = await ver(); conta(`${q} com ${d} contra ${v.deles}`, v.quadra === q && v.minha === d && v.deles !== d, `${Date.now() - t} ms, geometrias ${v.geometries}, texturas ${v.textures}`); return v; };
  const voltas = [];
  for (let k = 0; k < 2; k++) { await ir('orla', 'vila'); await ir('viaduto', 'trilho'); await ir('morro', 'mare'); voltas.push(await ir('morro', 'alvorada')); }
  conta('memória igual depois da segunda volta', voltas[1].geometries <= voltas[0].geometries && voltas[1].textures <= voltas[0].textures);
  // Desiste e escolhe outra várias vezes seguidas: vale a última.
  for (const q of ['orla', 'viaduto']) { await escolher(q, 'vila'); await p.click('#confronto [data-voltar]'); }
  await escolher('orla', 'mare'); await pronto(); conta('escolhas rápidas ficam com a última', (await ver()).quadra === 'orla');
  await p.screenshot({ path: process.argv[2] ?? 'tools/.cache/fotos/trocar.jpg', type: 'jpeg', quality: 85 });
} finally { await nav.close(); }
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo'); process.exit(falhas ? 1 : 0);
