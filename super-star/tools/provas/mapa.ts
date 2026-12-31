/** Vista de cima de uma partida entre robôs, em quadradinhos. mapa.mjs <saida.svg> <semente> <t0> <passo> */
import fs from 'node:fs';
import { criarPartida, passo, segundoTempo } from '../../src/jogo/partida.ts';
import { CLUBES, escalar } from '../../src/jogo/clubes.ts';
const [, , saida = 'mapa.svg', semente = '1', t0 = '20', dt = '0.7'] = process.argv, m = criarPartida({ semente: +semente, times: [escalar(CLUBES[0]!), escalar(CLUBES[3]!)] }); let svg = '', k = 0, prox = +t0;
const E = 3.6, W = 105 * E + 12, H = 68 * E + 24;
while (k < 12) { passo(m); if (m.fase === 'intervalo') segundoTempo(m); if (m.tempo < prox) continue; prox += +dt; const X = (k % 3) * W, Y = Math.floor(k / 3) * H; k++; const px = (x: number): string => (X + 6 + (x + 52.5) * E).toFixed(1), pz = (z: number): string => (Y + 18 + (z + 34) * E).toFixed(1);
  svg += `<rect x="${px(-52.5)}" y="${pz(-34)}" width="${105 * E}" height="${68 * E}" fill="#3a7a35" stroke="#fff"/><line x1="${px(0)}" x2="${px(0)}" y1="${pz(-34)}" y2="${pz(34)}" stroke="#fff"/><rect x="${px(-52.5)}" y="${pz(-20)}" width="${16.5 * E}" height="${40 * E}" fill="none" stroke="#fff"/><rect x="${px(36)}" y="${pz(-20)}" width="${16.5 * E}" height="${40 * E}" fill="none" stroke="#fff"/><text x="${X + 8}" y="${Y + 13}" font-size="12">${m.tempo.toFixed(1)}s ${m.fase} dono ${m.dono?.id ?? '-'} rec ${m.receptor} ${m.dono ? `${m.dono.cmd.mx.toFixed(1)},${m.dono.cmd.mz.toFixed(1)} ${m.dono.pedido?.acao ?? ''}` : ''}</text>`;
  for (const p of m.atletas) if (!p.expulso) svg += `<line x1="${px(p.x)}" y1="${pz(p.z)}" x2="${px(p.x + p.vx * 0.7)}" y2="${pz(p.z + p.vz * 0.7)}" stroke="#ff0"/><circle cx="${px(p.x)}" cy="${pz(p.z)}" r="5" fill="${p.time ? '#222' : '#d22'}" ${m.dono === p ? 'stroke="#0ff" stroke-width="2"' : ''}/><text x="${px(p.x)}" y="${+pz(p.z) + 3}" font-size="7" text-anchor="middle" fill="#fff">${p.id}</text>`;
  svg += `<circle cx="${px(m.bola.x)}" cy="${pz(m.bola.z)}" r="${3 + m.bola.y}" fill="#fff"/>`; }
fs.writeFileSync(saida, `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 3}" height="${H * 4}"><rect width="100%" height="100%" fill="#ddd"/>${svg}</svg>`);
