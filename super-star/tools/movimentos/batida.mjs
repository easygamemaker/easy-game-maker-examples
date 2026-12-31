/** Acha o instante da batida: pico de velocidade da ponta do pé (ou da mão). node batida.mjs <arquivo> [pe|mao] [t0] [t1] */
import { abrir } from './fonte.mjs';
const [arq, que = 'pe', a = '0.1', b = '99'] = process.argv.slice(2); const f = await abrir(arq), dt = 1 / 60;
for (const s of [0, 1]) { let ant = null; const v = []; for (let t = +a; t < Math.min(+b, f.duracao - 0.05); t += dt) { const q = f.ler(t), p = (que === 'pe' ? q.pes[s].dedos : q.maos[s]).clone(); if (ant) v.push([p.distanceTo(ant) / dt, +t.toFixed(2), +p.y.toFixed(2), que === 'pe' ? +q.pes[s].calcanhar.y.toFixed(2) : 0]); ant = p; }
  const picos = []; for (const x of [...v].sort((m, n) => n[0] - m[0])) { if (picos.every((k) => Math.abs(k[1] - x[1]) > 0.4)) picos.push(x); if (picos.length > 3) break; }
  console.log(arq.split('/').pop(), s ? 'D' : 'E', picos.map((x) => `${x[1]}s v${x[0].toFixed(1)} y${x[2]}`).join(' | ')); }
