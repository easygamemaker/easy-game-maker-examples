/** A rede como tecido: pontos ligados por fios, presos nas traves, no chão e em dois tirantes. Sem desenho aqui. Hot path: mutates in place for per-frame speed. */
import { GOL } from '../jogo/campo.ts';

const DT = 1 / 60, MALHA = 0.25, VOLTAS = 7, FROUXA = 1.007, PESO = 4.2, AR = 0.978, RAIO = 0.11;
/** Bola nas medidas do gol: x para dentro da rede, y para cima, z pela linha. */
export interface NaRede { x: number; y: number; z: number }
type Lado = 0 | 1 | 2 | 3;   // fundo, teto, lado +z, lado -z
export interface Pano { nx: number; ny: number; /** Ponto de cada canto da malha, linha a linha. */ pontos: Int32Array; /** Metros pano afora, para a textura. */ uv: Float32Array }

export class Rede {
  readonly pos: Float32Array; readonly panos: Pano[] = []; acordada = 0;
  private readonly antes: Float32Array; private readonly fixo: Uint8Array; private readonly lado: Uint8Array; private readonly fios: Int32Array; private readonly comp: Float32Array; private resto = 0; private readonly perto: number[] = [];
  /** Contas de fio por passo: a medida do custo que não depende da máquina. */
  get trabalho(): number { return this.comp.length * VOLTAS; }
  constructor() {
    const p: number[] = [], lado: number[] = [], fixo: number[] = [], achar = new Map<string, number>(), fios: number[] = [], comp: number[] = [], visto = new Set<string>(), m = GOL.meia + GOL.trave, { alto, fundo } = GOL;
    const ponto = (x: number, y: number, z: number, l: Lado): number => { const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`, i = achar.get(k); if (i !== undefined) return i; const n = lado.length; p.push(x, y, z); lado.push(l); fixo.push(x < 0.001 || y < 0.001 || (x > fundo - 0.001 && y > alto - 0.001 && Math.abs(z) > m - 0.001) ? 1 : 0); achar.set(k, n); return n; };
    const fio = (a: number, b: number): void => { const k = a < b ? `${a}-${b}` : `${b}-${a}`; if (visto.has(k)) return; visto.add(k); fios.push(a, b); comp.push(Math.hypot(p[a * 3]! - p[b * 3]!, p[a * 3 + 1]! - p[b * 3 + 1]!, p[a * 3 + 2]! - p[b * 3 + 2]!) * FROUXA); };
    const pano = (w: number, h: number, l: Lado, f: (u: number, v: number) => [number, number, number], v0 = 0): void => {
      const nx = Math.round(w / MALHA), ny = Math.round(h / MALHA), pontos = new Int32Array((nx + 1) * (ny + 1)), uv = new Float32Array(pontos.length * 2);
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i; pontos[k] = ponto(...f(i / nx, j / ny), l); uv[k * 2] = (i / nx) * w; uv[k * 2 + 1] = v0 + (j / ny) * h; if (i) fio(pontos[k - 1]!, pontos[k]!); if (j) fio(pontos[k - nx - 1]!, pontos[k]!); }
      this.panos.push({ nx, ny, pontos, uv });
    };
    pano(2 * m, alto, 0, (u, v) => [fundo, v * alto, (u * 2 - 1) * m]); pano(2 * m, fundo, 1, (u, v) => [(1 - v) * fundo, alto, (u * 2 - 1) * m], alto); pano(fundo, alto, 2, (u, v) => [u * fundo, v * alto, m]); pano(fundo, alto, 3, (u, v) => [u * fundo, v * alto, -m]);
    this.pos = Float32Array.from(p); this.antes = Float32Array.from(p); this.lado = Uint8Array.from(lado); this.fixo = Uint8Array.from(fixo); this.fios = Int32Array.from(fios); this.comp = Float32Array.from(comp);
    // Os tirantes puxam os cantos de trás para fora; depois a rede assenta com o próprio peso.
    for (let i = 0; i < lado.length; i++) if (this.fixo[i] && this.pos[i * 3]! > fundo - 0.001 && this.pos[i * 3 + 1]! > alto - 0.001) { this.pos[i * 3]! += 0.16; this.pos[i * 3 + 1]! -= 0.03; this.pos[i * 3 + 2]! *= 1.012; this.antes.set(this.pos.subarray(i * 3, i * 3 + 3), i * 3); }
    for (let i = 0; i < 240; i++) this.passo(null); this.acordada = 0;
  }
  /** Avança o tempo; sem bola por perto e já parada, a rede dorme. Devolve se algo se mexeu. */
  passar(dt: number, bola: NaRede | null): boolean {
    const m = GOL.meia, toca = bola && bola.x > -0.3 && bola.x < GOL.fundo + 1.6 && Math.abs(bola.z) < m + 0.9 && bola.y < GOL.alto + 0.6 ? bola : null; if (toca) this.acordada = 3.5; if (this.acordada <= 0) { this.resto = 0; return false; }
    this.acordada -= dt; this.resto = Math.min(this.resto + dt, 0.1); while (this.resto >= DT - 1e-6) { this.passo(toca); this.resto -= DT; } return true;
  }
  private passo(b: NaRede | null): void {
    const { pos, antes, fixo, fios, comp } = this, n = fixo.length;
    for (let i = 0; i < n; i++) { if (fixo[i]) continue; const k = i * 3; for (let e = 0; e < 3; e++) { const v = (pos[k + e]! - antes[k + e]!) * AR; antes[k + e] = pos[k + e]!; pos[k + e]! += v; } pos[k + 1]! -= PESO * DT * DT; }
    // Só os fios ao alcance da bola entram na conta do toque.
    this.perto.length = 0; if (b) for (let i = 0; i < n; i++) { const k = i * 3; if (!fixo[i] && Math.abs(pos[k]! - b.x) < 1.6 && Math.abs(pos[k + 1]! - b.y) < 1.2 && Math.abs(pos[k + 2]! - b.z) < 1.2) this.perto.push(i); }
    for (let v = 0; v < VOLTAS; v++) {
      for (let f = 0; f < comp.length; f++) {
        const a = fios[f * 2]!, c = fios[f * 2 + 1]!, i = a * 3, j = c * 3, dx = pos[j]! - pos[i]!, dy = pos[j + 1]! - pos[i + 1]!, dz = pos[j + 2]! - pos[i + 2]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d <= comp[f]!) continue;   // Fio só puxa, não empurra.
        const ma = fixo[a] ? 0 : 1, mc = fixo[c] ? 0 : 1, s = ma + mc; if (!s) continue; const q = (d - comp[f]!) / (d * s); pos[i]! += dx * q * ma; pos[i + 1]! += dy * q * ma; pos[i + 2]! += dz * q * ma; pos[j]! -= dx * q * mc; pos[j + 1]! -= dy * q * mc; pos[j + 2]! -= dz * q * mc;
      }
      if (b) this.empurrar(b);
    }
  }
  /** A bola empurra os fios à sua volta para fora, em forma de tenda. */
  private empurrar(b: NaRede): void {
    const { pos, lado } = this, dentro = Math.abs(b.z) < GOL.meia + 0.02 && b.y < GOL.alto + 0.02;
    for (const i of this.perto) {
      const k = i * 3, x = pos[k]! - b.x, y = pos[k + 1]! - b.y, z = pos[k + 2]! - b.z, l = lado[i]!, r = l === 0 ? Math.hypot(y, z) : l === 1 ? Math.hypot(x, z) : Math.hypot(x, y); if (r > 0.55) continue; const quer = RAIO + 0.03 - Math.max(0, r - 0.1) * 0.5;
      if (l === 0) { if (x < quer) pos[k]! += quer - x; } else if (l === 1) { if (dentro ? y < quer : y > -quer) { if (Math.abs(y) < 0.4) pos[k + 1]! += dentro ? quer - y : -quer - y; } } else { const s = l === 2 ? 1 : -1, d = z * s; if (Math.abs(d) < 0.4) { if (dentro ? d < quer : d > -quer) pos[k + 2]! += (dentro ? quer - d : -quer - d) * s; } }
    }
  }
  /** Chute de lado ou por cima: o tranco se espalha em volta do ponto. */
  sacudir(b: NaRede, vx: number, vy: number, vz: number): void { this.acordada = 3.5; for (let i = 0; i < this.lado.length; i++) { if (this.fixo[i]) continue; const k = i * 3, d = Math.hypot(this.pos[k]! - b.x, this.pos[k + 1]! - b.y, this.pos[k + 2]! - b.z), f = Math.exp(-d * d * 1.6) * 0.3 * DT; this.antes[k]! -= vx * f; this.antes[k + 1]! -= vy * f; this.antes[k + 2]! -= vz * f; } }
}
