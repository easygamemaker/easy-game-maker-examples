// Fotografa a mesma cena em cada fase: node tools/fotografar.mjs <pasta> [cenas] [níveis de realismo]   TURNO=1..3 escolhe a hora do dia
// Exige o jogo servido em URL (padrão http://127.0.0.1:5260). Roda na placa de vídeo, uma página por vez.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [pasta = 'tools/.cache/fotos', cenas = 'escada', fases = '0,1,2,3,4,5'] = process.argv.slice(2);
const [L, A] = (process.env.TAMANHO ?? '1280x720').split('x').map(Number);
const URL_JOGO = process.env.URL_JOGO ?? 'http://127.0.0.1:5260/';
mkdirSync(pasta, { recursive: true });
setTimeout(() => { console.error('tempo esgotado'); process.exit(1); }, 100_000).unref();

/** x, z, giro, altura do olhar, inimigos parados, quadros antes da foto e teclas presas. */
const CENAS = {
  escada: { x: 0.35, z: 1.5, giro: 0.03, olhar: 0.17, ini: [[-0.7, -8.5], [0.9, -13.8]], quadros: 50 },
  praca: { x: 0.9, z: -14.6, giro: 0.12, olhar: 0.06, ini: [[-2.2, -20], [2.4, -25], [0.4, -26.4]], quadros: 50 },
  tiro: { x: 0.9, z: -14.6, giro: 0.12, olhar: 0.05, ini: [[-2.2, -20], [2.4, -25], [0.4, -26.4]], quadros: 52, teclas: ['Mouse0'] },
  mira: { x: 0.4, z: -14.8, giro: 0.02, olhar: 0.03, ini: [[-0.3, -24], [2.4, -25]], quadros: 60, teclas: ['Mouse2'] },
  alto: { x: 0.5, z: -38, giro: 0.1, olhar: 0.03, ini: [[-1.4, -46], [2.8, -44]], quadros: 50 },
  queda: { x: 0.2, z: -16, giro: -0.05, olhar: -0.09, ini: [[0.4, -19.5]], quadros: 230, teclas: ['Mouse0'], ate: 40 },
  chefe: { x: 0.4, z: -38.6, giro: 0.02, olhar: 0.03, ini: [], chefe: [0, -45], quadros: 30 },
  retrato: { x: 0.35, z: -42.6, giro: 0.05, olhar: -0.05, ini: [], chefe: [0, -45], quadros: 20 },
  corpo: { x: 0.2, z: -16, giro: 0, olhar: -0.1, ini: [[0.4, -18.4]], quadros: 30, teclas: ['KeyC'] },
};

const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', process.env.PLACA === 'intel' ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
const erros = [];
try {
  const pagina = await navegador.newPage({ viewport: { width: L, height: A } });
  pagina.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text().slice(0, 900)));
  pagina.on('pageerror', (e) => erros.push(String(e.stack ?? e).slice(0, 900)));
  await pagina.goto(URL_JOGO);
  await pagina.waitForFunction(() => window.__ENSAIO__, null, { timeout: 30_000 });
  await pagina.evaluate(() => window.__ENSAIO__.pronto);
  await pagina.evaluate((n) => window.__ENSAIO__.mudarTurno(n), Number(process.env.TURNO ?? 1) - 1);
  for (const nome of cenas.split(',')) {
    await pagina.evaluate(async (c) => {
      const e = window.__ENSAIO__;
      e.parar(c.z, 11);
      e.missaoEm(99);
      e.corpo.position.x = c.x;
      e.controle.setLook(c.giro, c.olhar);
      for (const [x, z] of c.ini) e.por(x, z);
      if (c.chefe) e.por(...c.chefe, true);
      for (const t of c.teclas ?? []) e.game.input.press(t);
      for (let i = 0; i < c.quadros; i++) {
        if (i === c.ate) for (const t of c.teclas ?? []) e.game.input.release(t);
        e.game.engine.step(1 / 60);
      }
      for (const t of c.teclas ?? []) e.game.input.release(t);
    }, CENAS[nome]);
    for (const f of fases.split(',')) {
      const url = await pagina.evaluate((n) => {
        const e = window.__ENSAIO__;
        e.mudarFase(Number(n));
        e.game.engine.step(0);
        return e.game.engine.canvas.toDataURL('image/jpeg', 0.9);
      }, f);
      const { writeFileSync } = await import('node:fs');
      writeFileSync(join(pasta, `${nome}-${f}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    if (process.env.TELA) await pagina.screenshot({ path: join(pasta, `${nome}-tela.png`) });
  }
} finally {
  await navegador.close();
}
console.log(erros.length ? [...new Set(erros)].slice(0, 6).join('\n---\n') : 'sem erros');
