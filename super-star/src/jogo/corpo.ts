/** Como o atleta corre, vira, gesticula e esbarra. Hot path: mutates in place for per-frame speed. */
import { CAMPO, DT, giroCurto, limitar } from './campo.ts';
import { aoMundo, criarGesto, MOLDES, velCaptura, type NomeGesto } from './gestos.ts';
import type { Atleta, Comando, Gesto, Partida } from './tipos.ts';

export const CORRIDA = { trote: 5.9, pique: 8.1, comBola: 0.92, acelera: 15, piqueAcelera: 9.5, freia: 21, vira: 11, raio: 0.36 } as const;
export const frenteDe = (p: { rumo: number }): { x: number; z: number } => ({ x: Math.sin(p.rumo), z: Math.cos(p.rumo) });
export const distancia = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

export function maxima(p: Atleta, corre: boolean, comBola: boolean): number {
  const v = corre ? CORRIDA.pique * (0.9 + 0.14 * p.at.vel) * (0.88 + 0.12 * Math.min(1, p.energia * 3)) : CORRIDA.trote;
  return v * (comBola ? CORRIDA.comBola : 1);
}
/** Muda a velocidade em direção ao comando, com a força que as pernas têm. */
export function acelerar(v: { vx: number; vz: number }, c: Comando, topo: number, dt: number): void {
  const m = Math.min(1, Math.hypot(c.mx, c.mz)), l = Math.hypot(c.mx, c.mz) || 1, qx = (c.mx / l) * m * topo, qz = (c.mz / l) * m * topo, dx = qx - v.vx, dz = qz - v.vz, d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  const atual = Math.hypot(v.vx, v.vz), freia = dx * v.vx + dz * v.vz < 0, a = freia ? CORRIDA.freia : atual > CORRIDA.trote ? CORRIDA.piqueAcelera : CORRIDA.acelera, k = Math.min(1, (a * dt) / d);
  v.vx += dx * k; v.vz += dz * k;
}
/** Onde o corpo estará daqui a `t` segundos se o comando não mudar. */
export function futuro(p: Atleta, t: number, topo: number): { x: number; z: number } {
  const q = { vx: p.vx, vz: p.vz }; let x = p.x, z = p.z; const n = 6, h = t / n;
  for (let i = 0; i < n; i++) { acelerar(q, p.cmd, topo, h); x += q.vx * h; z += q.vz * h; }
  return { x, z };
}

export function gesticular(p: Atleta, nome: NomeGesto, espelha = false): Gesto { const g = criarGesto(nome, espelha); g.de = { x: p.x, z: p.z }; p.gesto = g; return g; }

export function moverAtleta(m: Partida, p: Atleta, dt = DT): void {
  p.livre = Math.max(0, p.livre - dt); p.dribla = Math.max(0, p.dribla - dt); p.desdeToque += dt; p.toque -= dt;
  const g = p.gesto, dono = m.dono === p;
  if (g) {
    g.t += dt; const k = MOLDES[g.nome];
    if (g.vai && g.de && g.t <= g.chave) {
      // Chega ao ponto certo no instante do contato, sem tranco no começo nem no fim.
      const falta = Math.max(dt, g.chave - g.t + dt); let vx = (g.vai.x - p.x) / falta, vz = (g.vai.z - p.z) / falta;
      const v = Math.hypot(vx, vz), teto = 9.5; if (v > teto) { vx *= teto / v; vz *= teto / v; }
      const f = Math.min(1, dt * 22 + g.t / g.chave); p.vx += (vx - p.vx) * f; p.vz += (vz - p.vz) * f;
    } else if (k.raiz > 0) {
      const c = velCaptura(g), w = aoMundo(p.rumo, c.x, c.z), f = Math.min(1, dt * 12) * k.raiz; p.vx += (w.x - p.vx) * f; p.vz += (w.z - p.vz) * f;
    } else { if (k.tipo === 'drible') acelerar(p, p.cmd, maxima(p, p.cmd.corre, true), dt); else { const f = 1 - 1.6 * dt; p.vx *= f; p.vz *= f; } }
    if (g.t >= g.dur) p.gesto = null;
  } else {
    const c = p.cmd, corre = c.corre && p.energia > 0.02; acelerar(p, c, maxima(p, corre, dono) * (m.humano.time === p.time ? 1 : m.dif[p.time].vel), dt);
    const v = Math.hypot(p.vx, p.vz), b = m.bola; let quer = p.rumo;
    if (c.encara && !(corre && v > 5)) quer = Math.atan2(b.x - p.x, b.z - p.z); else if (v > 0.5) quer = Math.atan2(p.vx, p.vz); else if (Math.hypot(c.mx, c.mz) < 0.1 && !dono && m.fase === 'jogo') quer = Math.atan2(b.x - p.x, b.z - p.z);
    p.rumo += limitar(giroCurto(p.rumo, quer), -CORRIDA.vira * dt, CORRIDA.vira * dt);
  }
  const v = Math.hypot(p.vx, p.vz);
  p.energia = limitar(p.energia + (v > 6.6 ? -0.055 : v < 3 ? 0.05 : 0.022) * dt, 0, 1);
  p.x = limitar(p.x + p.vx * dt, -CAMPO.meioX - 4, CAMPO.meioX + 4); p.z = limitar(p.z + p.vz * dt, -CAMPO.meioZ - 4, CAMPO.meioZ + 4);
}

const deitado = (p: Atleta): boolean => { const t = p.gesto && MOLDES[p.gesto.nome].tipo; return t === 'queda' || p.gesto?.nome === 'carrinho' || p.gesto?.nome === 'tesoura' || (t === 'defesa' && p.gesto!.nome.startsWith('mergulho')); };
/** Ninguém atravessa ninguém: o mais forte cede menos. */
export function separar(l: Atleta[]): void {
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i]!, b = l[j]!; if (a.expulso || b.expulso || deitado(a) || deitado(b)) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = CORRIDA.raio * 2; if (d >= min || d < 1e-6) continue;
    const f = (0.5 + (b.at.forca - a.at.forca) * 0.4), e = min - d, nx = dx / d, nz = dz / d;
    a.x -= nx * e * f; a.z -= nz * e * f; b.x += nx * e * (1 - f); b.z += nz * e * (1 - f);
    const va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz; if (va > vb) { const media = va * (1 - f) + vb * f, t = 0.35; a.vx += (media - va) * nx * t; a.vz += (media - va) * nz * t; b.vx += (media - vb) * nx * t; b.vz += (media - vb) * nz * t; }
  }
}
