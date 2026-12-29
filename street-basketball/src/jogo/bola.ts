/** Física da bola solta: chão, aro, tabela, rede e alambrado. Hot path: mutates in place for per-frame speed. */
import { ARO_R, ARO_X, ARO_Y, BOLA_R, GRAVIDADE, LADO, MEIO, TABELA, TABELA_X, type Lado } from './quadra.ts';

export interface Corpo { x: number; y: number; z: number; vx: number; vy: number; vz: number }
export type Toque = 'chao' | 'aro' | 'tabela' | 'grade' | 'cesta';
export interface Batida { tipo: Toque; lado: Lado; forca: number }

const SUB = 4;
const ARAME = 0.01;
/** Comprimento da rede, em metros. */
const REDE = 0.5;
/** A grade fica atrás das linhas: a bola nunca sai do jogo. */
const FOLGA_X = 1.5, FOLGA_Z = 1.1;

function refletir(b: Corpo, nx: number, ny: number, nz: number, volta: number, atrito: number): number {
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn >= 0) return 0;
  const tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz;
  b.vx = tx * atrito - vn * nx * volta; b.vy = ty * atrito - vn * ny * volta; b.vz = tz * atrito - vn * nz * volta;
  return -vn;
}

export function passarBola(b: Corpo, dt: number, bateu: (e: Batida) => void): void {
  const h = dt / SUB;
  for (let i = 0; i < SUB; i++) {
    const antes = b.y;
    b.vy -= GRAVIDADE * h;
    b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    if (b.y < BOLA_R) { b.y = BOLA_R; const f = refletir(b, 0, 1, 0, 0.74, 0.93); if (f > 0.6) bateu({ tipo: 'chao', lado: 1, forca: f }); else if (f > 0) b.vy = 0; }
    const gx = MEIO + FOLGA_X, gz = LADO + FOLGA_Z;
    if (Math.abs(b.x) > gx) { const s = Math.sign(b.x); b.x = gx * s; const f = refletir(b, -s, 0, 0, 0.45, 0.8); if (f > 0.5) bateu({ tipo: 'grade', lado: 1, forca: f }); }
    if (Math.abs(b.z) > gz) { const s = Math.sign(b.z); b.z = gz * s; const f = refletir(b, 0, 0, -s, 0.45, 0.8); if (f > 0.5) bateu({ tipo: 'grade', lado: 1, forca: f }); }
    const lado: Lado = b.x > 0 ? 1 : -1;
    if (Math.abs(b.x) < ARO_X - 1) continue;
    const dx = b.x - ARO_X * lado, r = Math.hypot(dx, b.z);
    // Passou pelo aro de cima para baixo: valeu.
    if (antes > ARO_Y && b.y <= ARO_Y && r < ARO_R - 0.02) {
      bateu({ tipo: 'cesta', lado, forca: Math.abs(b.vy) });
    }
    // Dentro da rede: a malha leva a bola para o meio e a freia aos poucos.
    if (b.vy < 0 && r < ARO_R && b.y < ARO_Y && b.y > ARO_Y - REDE) {
      const k = Math.exp(-13 * h);
      b.vx = b.vx * k - dx * 90 * h; b.vz = b.vz * k - b.z * 90 * h; b.vy *= Math.exp(-5.5 * h * Math.min(1, (ARO_Y - b.y) / 0.15));
    }
    // Aro: distância da bola ao ponto mais próximo do círculo de ferro.
    if (r > 1e-4) {
      const px = (dx / r) * ARO_R, pz = (b.z / r) * ARO_R;
      const ex = dx - px, ey = b.y - ARO_Y, ez = b.z - pz, d = Math.hypot(ex, ey, ez);
      const min = BOLA_R + ARAME;
      if (d < min && d > 1e-5) {
        const nx = ex / d, ny = ey / d, nz = ez / d;
        b.x += nx * (min - d); b.y += ny * (min - d); b.z += nz * (min - d);
        const f = refletir(b, nx, ny, nz, 0.52, 0.96); if (f > 0.4) bateu({ tipo: 'aro', lado, forca: f });
      }
    }
    // Tabela: uma placa fina, com quina arredondada pelo raio da bola.
    const tx = Math.abs(b.x) - TABELA_X;
    const cy = Math.min(TABELA.y1, Math.max(TABELA.y0, b.y)), cz = Math.min(TABELA.z, Math.max(-TABELA.z, b.z));
    const ox = tx < 0.02 ? Math.min(0, tx) : tx - 0.04, oy = b.y - cy, oz = b.z - cz, d = Math.hypot(ox, oy, oz);
    if (d < BOLA_R && Math.abs(tx) < 0.3) {
      const nx = d > 1e-5 ? (ox / d) * lado : -lado, ny = d > 1e-5 ? oy / d : 0, nz = d > 1e-5 ? oz / d : 0;
      b.x += nx * (BOLA_R - d); b.y += ny * (BOLA_R - d); b.z += nz * (BOLA_R - d);
      const f = refletir(b, nx, ny, nz, 0.68, 0.97); if (f > 0.4) bateu({ tipo: 'tabela', lado, forca: f });
    }
  }
}

/** Velocidade para sair de `b` e cair em (x, y, z) passando `folga` metros acima do ponto mais alto. */
export function lancar(b: Corpo, x: number, y: number, z: number, folga: number): number {
  const topo = Math.max(b.y, y) + folga;
  b.vy = Math.sqrt(2 * GRAVIDADE * (topo - b.y));
  const t = b.vy / GRAVIDADE + Math.sqrt((2 * (topo - y)) / GRAVIDADE);
  b.vx = (x - b.x) / t; b.vz = (z - b.z) / t;
  return t;
}
