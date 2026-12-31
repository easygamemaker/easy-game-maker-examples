/** Física da bola: arrasto, efeito, quique, rolagem, traves e rede. Hot path: mutates in place for per-frame speed. */
import { CAMPO, DT, GOL } from './campo.ts';

export const BOLA = { r: 0.11, g: 9.81, arrasto: 0.0105, quique: 0.62, atrito: 0.8, efeito: 0.006, perdeEfeito: 0.45, rolaC: 1.8, rolaK: 0.22, assenta: 1 } as const;
export interface Bola { x: number; y: number; z: number; vx: number; vy: number; vz: number; /** Efeito lateral, em radianos por segundo. */ giro: number }
export type Batida = 'trave' | 'rede' | 'chao' | null;

export const criarBola = (x = 0, z = 0): Bola => ({ x, y: BOLA.r, z, vx: 0, vy: 0, vz: 0, giro: 0 });
export const rapidez = (b: Bola): number => Math.hypot(b.vx, b.vy, b.vz);
export const noChao = (b: Bola): boolean => b.y <= BOLA.r + 1e-4 && Math.abs(b.vy) < BOLA.assenta;

export function voar(b: Bola, dt: number): Batida {
  let bateu: Batida = null;
  if (noChao(b)) {
    b.vy = 0; b.y = BOLA.r;
    const v = Math.hypot(b.vx, b.vz), k = v > 0 ? Math.max(0, v - (BOLA.rolaC + BOLA.rolaK * v) * dt) / v : 0;
    b.vx *= k; b.vz *= k; b.giro *= Math.exp(-3 * dt);
  } else {
    b.vy -= BOLA.g * dt;
    const a = 1 - BOLA.arrasto * rapidez(b) * dt, m = BOLA.efeito * b.giro * dt, vx = b.vx * a;
    b.vx = vx + b.vz * m; b.vz = b.vz * a - vx * m; b.vy *= a; b.giro *= Math.exp(-BOLA.perdeEfeito * dt);
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y < BOLA.r) {
    b.y = BOLA.r;
    if (b.vy < -BOLA.assenta) { b.vy *= -BOLA.quique; b.vx *= BOLA.atrito; b.vz *= BOLA.atrito; b.giro *= 0.7; bateu = 'chao'; } else b.vy = 0;
  }
  return bateu;
}

/** Tira a bola de dentro de uma barra e reflete a velocidade. (dx, dy, dz) vai da barra até a bola. */
function refletir(b: Bola, dx: number, dy: number, dz: number, raio: number): boolean {
  const d = Math.hypot(dx, dy, dz);
  if (d >= raio || d < 1e-6) return false;
  const nx = dx / d, ny = dy / d, nz = dz / d, v = b.vx * nx + b.vy * ny + b.vz * nz;
  b.x += nx * (raio - d); b.y += ny * (raio - d); b.z += nz * (raio - d);
  if (v < 0) { b.vx -= 1.65 * v * nx; b.vy -= 1.65 * v * ny; b.vz -= 1.65 * v * nz; b.giro = 0; }
  return true;
}

function traves(b: Bola, antesX: number, dt: number): Batida {
  const s = Math.sign(b.x), gx = s * CAMPO.meioX, raio = BOLA.r + GOL.trave;
  if (Math.abs(b.x - gx) < raio) {
    for (const l of [-1, 1]) if (b.y < GOL.alto + GOL.trave && refletir(b, b.x - gx, 0, b.z - l * (GOL.meia + GOL.trave), raio)) return 'trave';
    if (Math.abs(b.z) < GOL.meia + GOL.trave && refletir(b, b.x - gx, b.y - (GOL.alto + GOL.trave), 0, raio)) return 'trave';
  }
  const fora = b.x * s - CAMPO.meioX;
  if (fora <= 0 || fora > GOL.fundo + 1.5) return null;
  const dentro = Math.abs(b.z) < GOL.meia && b.y < GOL.alto, vinha = antesX * s <= CAMPO.meioX + BOLA.r;
  if (dentro || (vinha && Math.abs(b.z) < GOL.meia + 0.3 && b.y < GOL.alto)) return prender(b, s, antesX, dt);
  // Por fora: a rede lateral e a de cima seguram a bola.
  if (fora < GOL.fundo && b.y < GOL.alto && Math.abs(b.z) < GOL.meia + BOLA.r) { b.z = Math.sign(b.z) * (GOL.meia + BOLA.r); b.vz *= -0.15; b.vx *= 0.5; return 'rede'; }
  return null;
}

/** O fundo da rede é uma mola frouxa: `mola` por segundo ao quadrado, `freio` por segundo, `volta` em metros por segundo. */
export const REDE = { mola: 620, freio: 15, volta: 2.2 } as const;
/** Dentro do gol: o fundo estufa e devolve a bola devagar; os lados e o teto a seguram. */
function prender(b: Bola, s: number, antesX: number, dt: number): Batida {
  const folga = BOLA.r; let bateu = false;
  const plano = CAMPO.meioX + GOL.fundo - folga, entra = b.x * s - plano;
  if (entra > 0 && b.y < 0.24) { b.x = s * plano; b.vx *= -0.12; b.vz *= 0.4; bateu = true; }   // A barra de baixo não cede.
  else if (entra > 0) {
    b.vx -= s * (REDE.mola * entra + REDE.freio * Math.max(0, b.vx * s)) * dt; if (b.vx * s < -REDE.volta) b.vx = -s * REDE.volta;
    const solta = Math.exp(-7 * dt); b.vz *= solta; b.vy *= solta; bateu = antesX * s <= plano;
  }
  if (Math.abs(b.z) > GOL.meia - folga) { b.z = Math.sign(b.z) * (GOL.meia - folga); b.vz *= -0.08; b.vx *= 0.4; bateu = true; }
  if (b.y > GOL.alto - folga) { b.y = GOL.alto - folga; b.vy *= -0.1; bateu = true; }
  if (bateu) b.giro = 0;
  return bateu ? 'rede' : null;
}

export function passoBola(b: Bola, dt = DT): Batida {
  // Perto do gol o passo encolhe, para um chute forte não atravessar a trave.
  const perto = Math.abs(b.x) > CAMPO.meioX - 2, n = perto ? Math.max(1, Math.ceil((rapidez(b) * dt) / 0.08)) : 1;
  let bateu: Batida = null;
  for (let i = 0; i < n; i++) { const antes = b.x, c = voar(b, dt / n), t = Math.abs(b.x) > CAMPO.meioX - 0.5 ? traves(b, antes, dt / n) : null; bateu = t ?? bateu ?? c; }
  return bateu;
}

/** Onde a bola estará: x, y, z a cada `PREVE.dt` segundos. */
export const PREVE = { dt: 1 / 30, n: 105 } as const;
const copia = criarBola();
export function prever(b: Bola, sai: Float32Array): Float32Array {
  Object.assign(copia, b);
  for (let i = 0; i < PREVE.n; i++) { sai[i * 3] = copia.x; sai[i * 3 + 1] = copia.y; sai[i * 3 + 2] = copia.z; voar(copia, PREVE.dt); }
  return sai;
}

const C = BOLA.rolaC, K = BOLA.rolaK;
/** Velocidade inicial para a bola rasteira percorrer `d` metros e chegar a `chega` m/s, e o tempo que leva. */
export function rolar(d: number, chega: number): { v: number; t: number } {
  const anda = (v: number): number => (v - chega) / K - (C / (K * K)) * Math.log((C + K * v) / (C + K * chega));
  let a = chega, b = 60;
  for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (anda(m) < d) a = m; else b = m; }
  return { v: a, t: Math.log((C + K * a) / (C + K * chega)) / K };
}
/** Velocidade inicial para a bola rasteira andar `d` metros em `t` segundos. */
export const rolarEm = (d: number, t: number): number => Math.max(0, ((d + (C * t) / K) * K) / (1 - Math.exp(-K * t)) - C / K);

export interface Saida { vx: number; vy: number; vz: number; giro: number; t: number }
/** Chute de velocidade `vel` que passa pelo ponto pedido, já contando queda, arrasto e efeito. */
export function mirar(b: Bola, x: number, y: number, z: number, vel: number, giro = 0): Saida {
  const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1e-6, ux = dx / d, uz = dz / d;
  let alto = (y - b.y) / d, lado = 0, s: Saida = { vx: 0, vy: 0, vz: 0, giro, t: 0 };
  for (let i = 0; i < 9; i++) {
    const h = vel / Math.hypot(1, alto, lado);
    s = { vx: h * (ux - uz * lado), vz: h * (uz + ux * lado), vy: h * alto, giro, t: 0 };
    Object.assign(copia, { x: b.x, y: 50, z: b.z, vx: s.vx, vy: s.vy, vz: s.vz, giro });
    let t = 0, av = 0, ant = 0, ay = 50, al = 0;
    while (t < 5) { ant = av; ay = copia.y; al = (copia.x - b.x) * -uz + (copia.z - b.z) * ux; voar(copia, DT); t += DT; av = (copia.x - b.x) * ux + (copia.z - b.z) * uz; if (av >= d || copia.y < 1) break; }
    const f = av > ant ? Math.min(1, (d - ant) / (av - ant)) : 1, py = ay + (copia.y - ay) * f - 50 + b.y, pl = al + ((copia.x - b.x) * -uz + (copia.z - b.z) * ux - al) * f;
    s.t = t; alto += (y - py) / d; lado -= pl / d;
  }
  return s;
}
/** Bola alta que cai no ponto pedido, saindo com a inclinação dada (radianos). `cai` é a altura da chegada. */
export function lancar(b: Bola, x: number, z: number, inclina: number, cai: number = BOLA.r): Saida {
  const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1e-6; let a = 3, v = 45, t = 0;
  for (let i = 0; i < 18; i++) {
    const m = (a + v) / 2; Object.assign(copia, { x: 0, y: 50 + b.y, z: 0, vx: m * Math.cos(inclina), vy: m * Math.sin(inclina), vz: 0, giro: 0 }); t = 0;
    while (t < 7) { voar(copia, DT); t += DT; if (copia.vy < 0 && copia.y <= 50 + cai) break; }
    if (copia.x < d) a = m; else v = m;
  }
  const h = a * Math.cos(inclina) / d;
  return { vx: dx * h, vz: dz * h, vy: a * Math.sin(inclina), giro: 0, t };
}
