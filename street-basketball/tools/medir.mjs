// Mede, dentro do jogo, os critérios de movimento do plano. node tools/medir.mjs [semente] [segundos de jogo]
import { chromium } from 'playwright';
const [semente = '5', dura = '45'] = process.argv.slice(2);
setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 80_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_high_performance_gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 320, height: 180 } });
  p.on('pageerror', (e) => console.log('ERRO', String(e)));
  await p.goto(`http://127.0.0.1:5262/index.html?robo&semente=${semente}${process.env.EXTRA ?? ""}`);
  await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  console.log(JSON.stringify(await p.evaluate(async (dura) => {
    const { game, vivos } = window.jogo; window.jogo.comecar(); game.engine.stop();
    const V = vivos[0].antes.constructor, a = new V(), b = new V(), nomes = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'Head'];
    const osso = vivos.map((o) => nomes.map((n) => o.anim.corpo.getObjectByName(n))), ant = vivos.map(() => nomes.map(() => null)), vel = vivos.map(() => nomes.map(() => null)), pe = vivos.map(() => [null, null]), rotulo = vivos.map(() => '');
    const ini = vivos.map(() => [null, null]), apoios = [], corpoAnt = [], giroAnt = [], corpo = [], giros = [], trancos = [], pes = [], bola = [], bolaPulo = []; let bAnt = null, bVel = null;
    for (let q = 0; q < dura * 60; q++) {
      game.engine.step(1 / 60);
      const P = window.jogo.partida;
      vivos.forEach((o, i) => {
        const at = P.atletas[i], cp = o.anim.corpo.position, r = at.gesto ? at.gesto.nome : o.anim.chaveAtual;
        if (corpoAnt[i]) { const d = Math.hypot(cp.x - corpoAnt[i].x, cp.z - corpoAnt[i].z) * 100; if (d > 16) corpo.push([d, r, P.fase + ' ' + P.bola.modo]); let g = Math.abs(o.anim.corpo.rotation.y - giroAnt[i]) % (2 * Math.PI); g = Math.min(g, 2 * Math.PI - g) * 57.3; if (g > 14) giros.push([g, r]); } corpoAnt[i] = cp.clone(); giroAnt[i] = o.anim.corpo.rotation.y;
        osso[i].forEach((n, k) => {
          n.getWorldPosition(a); const c = [a.x - cp.x, a.y, a.z - cp.z];
          if (ant[i][k]) { const v = c.map((x, j) => (x - ant[i][k][j]) * 60); if (vel[i][k]) { const s = Math.hypot(...v.map((x, j) => x - vel[i][k][j])) / 60 * 100; trancos.push([s, nomes[k], rotulo[i] + '>' + r, +(at.gesto?.t ?? 0).toFixed(2)]); } vel[i][k] = v; }
          ant[i][k] = c;
        });
        // Todo o tempo de apoio, com a trava ou sem ela: quanto o pé andou do começo ao fim.
        for (const s of [0, 1]) {
          osso[i][2 + s].getWorldPosition(a); const voa = o.anim.sobe > 0.03, ap = !voa && o.anim.ultima.apoio[s] > 0.5 && a.y < o.anim.esq.tornozelo * 0.94 + 0.02;
          if (ap && !ini[i][s]) ini[i][s] = { p: a.clone(), m: 0, r, n: 0 };
          else if (ap) { const d = Math.hypot(a.x - ini[i][s].p.x, a.z - ini[i][s].p.z) * 100, e = ini[i][s]; if (d > e.m) { e.m = d; e.r2 = r; } e.n++; }
          else if (ini[i][s]) { if (ini[i][s].n > 3) apoios.push([ini[i][s].m, ini[i][s].r2 ?? ini[i][s].r]); ini[i][s] = null; }
        }
        for (const s of [0, 1]) { osso[i][2 + s].getWorldPosition(a); const t = o.anim.esq.travas[s]; if (t.preso) { if (pe[i][s]) pes.push([Math.hypot(a.x - pe[i][s].x, a.z - pe[i][s].z) * 100, r]); else pe[i][s] = a.clone(); } else pe[i][s] = null; }
        rotulo[i] = r;
        if (P.bola.modo === 'mao' && P.bola.dono === i && !o.anim.quique) { const m = Math.min(o.anim.esq.palma('D', 0, a).distanceTo(o.anim.bola), o.anim.esq.palma('E', 0, b).distanceTo(o.anim.bola)); bola.push([Math.abs(m - 0.12) * 100, r]); }
      });
      const bv = window.jogo.bola.position; if (bAnt) { const v = bv.clone().sub(bAnt); if (v.length() > 0.45) bolaPulo.push([P.eventos.map((e) => e.tipo).join() || '.', q, +(v.length() * 100).toFixed(0), P.bola.modo, P.atletas.map((x) => x.gesto?.nome ?? '-').join()]); } bAnt = bv.clone();
      if (q % 200 === 0) await new Promise((r) => setTimeout(r));
    }
    const pior = (l, n = 6) => { const m = new Map(); for (const x of l) { const c = x[1] + '|' + (x[2] ?? ''); if (!m.has(c) || m.get(c)[0] < x[0]) m.set(c, x); } return [...m.values()].sort((x, y) => y[0] - x[0]).slice(0, n).map((x) => [+x[0].toFixed(1), ...x.slice(1)]); };
    const pc = (l, f) => !l.length ? null : +[...l].map((x) => x[0]).sort((x, y) => x - y)[Math.floor(l.length * f)].toFixed(2);
    return { apoioMediana: pc(apoios, 0.5), apoio90: pc(apoios, 0.9), apoioPior: pior(apoios, 14), apoiosAcima3: +(apoios.filter((x) => x[0] > 3).length / apoios.length * 100).toFixed(1) + '% de ' + apoios.length, corpo: pior(corpo, 10), corpoN: corpo.length, giros: pior(giros, 10), girosN: giros.length, pesPior: pior(pes), pes99: pc(pes, 0.99), bolaPior: pior(bola), bola99: pc(bola, 0.99), tranco99: pc(trancos, 0.99), trancoPior: pior(trancos, 22), bolaPulo: bolaPulo.slice(0, 12), n: trancos.length };
  }, +dura), null, 0).replaceAll('],[', '],\n['));
} finally { await nav.close(); }
