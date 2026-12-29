// A mesma enterrada (ou arremesso) quadro a quadro, de perto.
// node tools/cravar.mjs <saida.jpg> <enterrada1|enterrada2|ponte|arremesso|...> [vista lado|frente|cima|tras] [dist m] [atleta 0-3] [quadros] [passos entre fotos] [segura s] [início s antes da chave]
import { chromium } from 'playwright';
import sharp from 'sharp';
const lista = process.argv[2].split(','), [, , , nome = 'enterrada1', vista = 'lado', d = '3.6', quem = '1', n = '20', cada = '3', segura = '0.6', antes = '0.45'] = process.argv;
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 100_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 720 } });
  p.on('pageerror', (e) => console.log('ERRO', String(e)));
  await p.goto('http://127.0.0.1:5262/index.html?direto&treino&semente=3'); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  const nomes = nome.split(','), vistas = vista.split(',');
  for (let k = 0; k < nomes.length; k++) {
    const r = await p.evaluate(({ nome, vista, d, quem, n, cada, segura, antes }) => {
      const j = window.jogo, g = j.game, B = j.partida.constructor; g.engine.stop(); j.comecar();
      const P = j.partida, a = P.atletas[quem], l = P.ataque(a.time), X = 9.55 * l;
      P.atletas.forEach((o, i) => { if (o !== a) { o.x = -8 * l; o.z = i * 2 - 3; } });
      a.x = X - l * d * 0.97; a.z = d * 0.26; const m = Math.hypot(X - a.x, a.z); a.vx = ((X - a.x) / m) * 5; a.vz = (-a.z / m) * 5; a.rumo = Math.atan2(a.vx, a.vz);
      P.dar(a);
      const ordem = ['voadora', 'ponte', 'enterrada1', 'enterrada2'], i = ordem.indexOf(nome), acaso = P.acaso;
      const com = { mx: 0, mz: 0, arrancar: i >= 0, arremessar: true, passar: false, roubar: false };
      a.comando = com; a.antes = com; a.folego = 1;
      if (i >= 0) P.acaso = () => [0.2, 0.55, 0.75, 0.95][i];
      P.finalizar(a); P.acaso = () => 0.4; if (i < 0) a.mira.qualidade = 1;
      const passar = P.passar.bind(P); let t = 0;
      P.passar = (c, dt) => passar(P.atletas.map((o) => (o === a ? { ...com, arremessar: t < window.fimChave + segura } : { ...com, arrancar: false, arremessar: false })), dt);
      const gg = a.gesto, chave = window.chave = window.jogo.quandoSolta?.(gg) ?? 0.95; window.fimChave = chave;
      const voo = i < 0 ? 0.9 : 0;
      while (t < chave + voo - antes) { g.engine.step(1 / 60); t += 1 / 60; }
      const cam = g.camera, c = document.createElement('canvas'); c.width = 480; c.height = 360; const cx = c.getContext('2d'), fotos = [], olho = { lado: [-1.0, 2.75, 4.6], frente: [-4.8, 2.5, 1.6], cima: [-0.9, 5.2, 1.3], tras: [2.2, 3.7, 2.4], rede: [-1.1, 2.75, 1.7] }[vista], mira = { cima: [-0.2, 2.9, 0], rede: [0, 2.88, 0], lado: [-0.6, 2.3, 0] }[vista] ?? [-0.3, 2.5, 0];
      for (let f = 0; f < n; f++) {
        for (let q = 0; q < cada; q++) { g.engine.step(1 / 60); t += 1 / 60; }
        const pos = cam.position.clone(), qt = cam.quaternion.clone(), fov = cam.fov;
        cam.position.set(X + olho[0] * l, olho[1], olho[2]); cam.lookAt(X + mira[0] * l, mira[1], mira[2]); cam.fov = 40; cam.aspect = 4 / 3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        const R = g.renderer; R.setRenderTarget(null); R.render(g.scene, cam); cx.drawImage(R.domElement, 0, 0, 480, 360);
        cx.fillStyle = '#000'; cx.fillRect(0, 0, 66, 18); cx.fillStyle = '#ff0'; cx.font = '14px sans-serif'; cx.fillText((t - chave).toFixed(2) + 's', 4, 14); fotos.push(c.toDataURL('image/jpeg', 0.85));
        cam.position.copy(pos); cam.quaternion.copy(qt); cam.fov = fov; cam.updateProjectionMatrix();
      }
      return fotos;
    }, { nome: nomes[k], vista: vistas[k % vistas.length], d: +d, quem: +quem, n: +n, cada: +cada, segura: +segura, antes: +antes });
    const col = 5, saida = lista[k] ?? lista[0].replace('.jpg', `-${nomes[k]}.jpg`);
    await sharp({ create: { width: 480 * col, height: 360 * Math.ceil(r.length / col), channels: 3, background: '#000' } }).composite(r.map((f, i) => ({ input: Buffer.from(f.split(',')[1], 'base64'), left: (i % col) * 480, top: Math.floor(i / col) * 360 }))).jpeg({ quality: 82 }).toFile(saida);
    console.log(saida);
  }
} finally { await nav.close(); }
