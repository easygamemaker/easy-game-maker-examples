/** Contato com muros e entre carros. Hot path: mutates in place for per-frame speed. */
import { limitar } from './comum.ts';
import type { Carro } from './carro.ts';
import { MASSA } from './carro.ts';

/** Empurra o carro para dentro e devolve a velocidade do choque. (nx, nz) aponta para longe do muro. */
export function baterNoMuro(c: Carro, nx: number, nz: number, dentro: number): number {
  c.x += nx * dentro; c.z += nz * dentro;
  const s = Math.sin(c.rumo), k = Math.cos(c.rumo);
  let wx = c.vx * s + c.vy * k, wz = c.vx * k - c.vy * s;
  const contra = wx * nx + wz * nz;
  if (contra >= 0) return 0;
  const tx = nz, tz = -nx, junto = wx * tx + wz * tz, atrito = Math.max(0, 1 - 0.012 * -contra - 0.002);
  wx = tx * junto * atrito - nx * contra * 0.18; wz = tz * junto * atrito - nz * contra * 0.18;
  // O muro endireita o carro: o bico gira para o lado em que ele já corria.
  const seno = (s * tx + k * tz) >= 0 ? 1 : -1, rumoDoMuro = Math.atan2(tx * seno, tz * seno), falta = Math.atan2(Math.sin(rumoDoMuro - c.rumo), Math.cos(rumoDoMuro - c.rumo));
  c.rumo += falta * limitar(-contra / 25, 0.02, 0.4); c.giro *= 0.4;
  const s2 = Math.sin(c.rumo), k2 = Math.cos(c.rumo);
  c.vx = wx * s2 + wz * k2; c.vy = wx * k2 - wz * s2;
  return -contra;
}

const RAIO = 0.98, MEIO = 1.75;
/** Dois carros, dois círculos em cada um. Devolve a velocidade do choque, ou 0. */
export function baterEntreCarros(a: Carro, b: Carro): number {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 32) return 0;
  let forte = 0;
  for (const i of [MEIO, 0, -MEIO]) for (const j of [MEIO, 0, -MEIO]) {
    const sa = Math.sin(a.rumo), ka = Math.cos(a.rumo), sb = Math.sin(b.rumo), kb = Math.cos(b.rumo);
    const dx = b.x + sb * j - a.x - sa * i, dz = b.z + kb * j - a.z - ka * i, d = Math.hypot(dx, dz);
    if (d >= RAIO * 2) continue;
    const nx = d > 1e-3 ? dx / d : ka, nz = d > 1e-3 ? dz / d : -sa, junta = (RAIO * 2 - d) / 2;
    a.x -= nx * junta; a.z -= nz * junta; b.x += nx * junta; b.z += nz * junta;
    const vax = a.vx * sa + a.vy * ka, vaz = a.vx * ka - a.vy * sa, vbx = b.vx * sb + b.vy * kb, vbz = b.vx * kb - b.vy * sb, chega = (vax - vbx) * nx + (vaz - vbz) * nz;
    if (chega <= 0) continue;
    forte = Math.max(forte, chega);
    const p = chega * 0.6;
    empurrar(a, -nx * p, -nz * p, i); empurrar(b, nx * p, nz * p, j);
  }
  return forte;
}
function empurrar(c: Carro, wx: number, wz: number, onde: number): void {
  const s = Math.sin(c.rumo), k = Math.cos(c.rumo), lado = wx * k - wz * s;
  c.vx += wx * s + wz * k; c.vy += lado;
  c.giro += limitar((lado * onde * MASSA) / 6000, -0.35, 0.35);
}
