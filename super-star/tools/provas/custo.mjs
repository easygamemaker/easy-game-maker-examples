/** Quanto cada parte da cena custa na placa integrada: tempo de quadro com cada peça desligada. */
import { chromium } from 'playwright';
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 75_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const abrir = async (semSol) => { const p = await (await nav.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', (e) => console.log('ERRO', String(e.stack).slice(0, 400)));
    if (semSol) await p.route('**/sol.ts*', async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace('float solDaCobertura(vec3 vista) {', 'float solDaCobertura(vec3 vista) { return 1.0;') }); });
    await p.goto('http://127.0.0.1:5270/?robo&semente=5'); await p.waitForFunction(() => window.pronto); await p.waitForTimeout(700);
    await p.evaluate(() => { const { game } = window.jogo, r = game.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); game.engine.stop(); const g = { torcida: [], estadio: [], bonecos: [], rede: [], gramado: [] };
      game.scene.traverse((o) => { if (!o.isMesh) return; const n = o.isInstancedMesh && o.geometry.type === 'PlaneGeometry' ? 'torcida' : o.isSkinnedMesh ? 'bonecos' : o.renderOrder === 3 ? 'rede' : o.geometry.type === 'BufferGeometry' ? 'estadio' : o.receiveShadow && !o.castShadow ? 'gramado' : null; if (n) g[n].push(o); });
      const um = async () => { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); r.render(game.scene, game.camera); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); for (let k = 0; k < 80 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((f) => setTimeout(f, 3)); const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return v; };
      window.medir = async (sem) => { const l = g[sem] ?? [], v = l.map((o) => o.visible); l.forEach((o) => { o.visible = false; }); await um(); const t = await um(); l.forEach((o, i) => { o.visible = v[i]; }); return t; }; });
    return p; };
  const com = await abrir(false), sem = await abrir(true), casos = [['tudo', com, ''], ['sem sol', sem, ''], ...['torcida', 'estadio', 'bonecos', 'rede', 'gramado'].map((n) => ['sem ' + n, com, n])], l = casos.map(() => []);
  for (let k = 0; k < 14; k++) for (const [i, [, p, n]] of casos.entries()) l[i].push(await p.evaluate((n) => window.medir(n), n));
  casos.forEach(([n], i) => { const v = l[i].sort((a, b) => a - b); console.log(n.padEnd(14), 'menor', v[0].toFixed(1), 'quartil', v[3].toFixed(1), 'meio', v[7].toFixed(1)); });
} finally { await nav.close(); }
