/** O circuito como uma curva fechada, medida em metros a partir da linha de chegada. `lado` positivo é a esquerda. */
import type { Circuito } from './circuitos.ts';
import { angulo, limitar, suave } from './comum.ts';

export interface Ponto { x: number; z: number; y: number; rumo: number; curva: number }
export interface Projecao { s: number; lado: number; i: number }
const ESPACO = 4, BRUTO = 1600;

/** Retas ligadas por arcos do raio pedido. Começa na linha de chegada, no meio da última reta. */
function arredondar(curvas: Circuito['curvas']): { x: number[]; z: number[] } {
  const x = [0], z = [0], m = curvas.length;
  curvas.forEach(([cx, cz, raio], i) => {
    const a = curvas[(i + m - 1) % m]!, b = curvas[(i + 1) % m]!;
    const la = Math.hypot(a[0] - cx, a[1] - cz), lb = Math.hypot(b[0] - cx, b[1] - cz);
    const ux = (a[0] - cx) / la, uz = (a[1] - cz) / la, vx = (b[0] - cx) / lb, vz = (b[1] - cz) / lb;
    const meio = Math.acos(limitar(ux * vx + uz * vz, -1, 1)) / 2, corte = Math.min(raio / Math.tan(meio), la * 0.48, lb * 0.48), r = corte * Math.tan(meio);
    const bis = Math.hypot(ux + vx, uz + vz), ox = cx + ((ux + vx) / bis) * (r / Math.sin(meio)), oz = cz + ((uz + vz) / bis) * (r / Math.sin(meio));
    const de = Math.atan2(cz + uz * corte - oz, cx + ux * corte - ox), giro = angulo(Math.atan2(cz + vz * corte - oz, cx + vx * corte - ox) - de), n = Math.max(4, Math.ceil(Math.abs(giro) * r / 2));
    for (let k = 0; k <= n; k++) { const t = de + (giro * k) / n; x.push(ox + Math.cos(t) * r); z.push(oz + Math.sin(t) * r); }
  });
  return { x, z };
}
/** Redistribui os pontos a distâncias iguais ao longo da curva fechada. */
function igualar(px: readonly number[], pz: readonly number[], n: number): { x: Float64Array; z: Float64Array; total: number } {
  const m = px.length, soma = [0];
  for (let i = 0; i < m; i++) soma.push(soma[i]! + Math.hypot(px[(i + 1) % m]! - px[i]!, pz[(i + 1) % m]! - pz[i]!));
  const total = soma[m]!, x = new Float64Array(n), z = new Float64Array(n);
  for (let k = 0, i = 0; k < n; k++) {
    const alvo = (k / n) * total;
    while (soma[i + 1]! < alvo) i++;
    const t = (alvo - soma[i]!) / (soma[i + 1]! - soma[i]!), j = (i + 1) % m;
    x[k] = px[i]! + (px[j]! - px[i]!) * t; z[k] = pz[i]! + (pz[j]! - pz[i]!) * t;
  }
  return { x, z, total };
}

export class Box {
  readonly ini = -460; readonly fim = 370;
  readonly muroIni = -335; readonly muroFim = 245;
  /** Onde vale o limite de velocidade. */
  readonly limiteIni = -330; readonly limiteFim = 240;
  readonly afastado: number; readonly muro: number;
  constructor(readonly lado: 1 | -1, largura: number) { this.afastado = lado * (largura / 2 + 14); this.muro = lado * (largura / 2 + 7); }
  dentro(d: number): boolean { return d > this.ini && d < this.fim; }
  desvio(d: number): number { return this.afastado * suave(this.ini, this.muroIni, d) * (1 - suave(this.muroFim, this.fim, d)); }
  vaga(equipe: number): number { return -90 + equipe * 22; }
}

export class Pista {
  readonly n: number; readonly passo: number; readonly comprimento: number; readonly largura: number;
  readonly x: Float64Array; readonly z: Float64Array; readonly y: Float64Array;
  readonly rumo: Float64Array; readonly curva: Float64Array;
  readonly muro: number; readonly box: Box;
  constructor(readonly dados: Circuito) {
    const forma = arredondar(dados.curvas), bruto = igualar(forma.x, forma.z, BRUTO);
    // Amacia a passagem de reta para arco, como a tangente de uma pista de verdade.
    for (let vez = 0; vez < 16; vez++) {
      const ax = Float64Array.from(bruto.x), az = Float64Array.from(bruto.z);
      for (let i = 0; i < BRUTO; i++) { const a = (i + BRUTO - 1) % BRUTO, b = (i + 1) % BRUTO; bruto.x[i] = ax[i]! * 0.5 + (ax[a]! + ax[b]!) * 0.25; bruto.z[i] = az[i]! * 0.5 + (az[a]! + az[b]!) * 0.25; }
    }
    const medido = igualar([...bruto.x], [...bruto.z], BRUTO).total;
    this.n = Math.round(medido / ESPACO);
    const fim = igualar([...bruto.x], [...bruto.z], this.n);
    this.comprimento = fim.total; this.passo = fim.total / this.n; this.x = fim.x; this.z = fim.z;
    this.largura = dados.largura; this.muro = dados.largura / 2 + dados.fuga; this.box = new Box(dados.ladoBox, dados.largura);
    this.rumo = new Float64Array(this.n); this.curva = new Float64Array(this.n); this.y = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const a = (i + this.n - 1) % this.n, b = (i + 1) % this.n;
      this.rumo[i] = Math.atan2(this.x[b]! - this.x[a]!, this.z[b]! - this.z[a]!);
      const s = i * this.passo, d = this.diferenca(s, 0), plano = suave(480, 780, Math.abs(d + 45)), f = (s / this.comprimento) * Math.PI * 2;
      this.y[i] = dados.relevo * plano * (0.62 * Math.sin(f * 2 + 0.6) + 0.38 * Math.sin(f * 5 + 2));
    }
    for (let i = 0; i < this.n; i++) this.curva[i] = angulo(this.rumo[(i + 1) % this.n]! - this.rumo[(i + this.n - 1) % this.n]!) / (2 * this.passo);
  }
  volta(s: number): number { const r = s % this.comprimento; return r < 0 ? r + this.comprimento : r; }
  /** Quanto `a` está à frente de `b`, pelo caminho mais curto. */
  diferenca(a: number, b: number): number { const d = this.volta(a - b); return d > this.comprimento / 2 ? d - this.comprimento : d; }

  em(s: number, r: Ponto = { x: 0, z: 0, y: 0, rumo: 0, curva: 0 }): Ponto {
    const f = this.volta(s) / this.passo, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    r.x = this.x[i]! + (this.x[j]! - this.x[i]!) * t; r.z = this.z[i]! + (this.z[j]! - this.z[i]!) * t; r.y = this.y[i]! + (this.y[j]! - this.y[i]!) * t;
    r.rumo = this.rumo[i]! + angulo(this.rumo[j]! - this.rumo[i]!) * t; r.curva = this.curva[i]! + (this.curva[j]! - this.curva[i]!) * t;
    return r;
  }
  mundo(s: number, lado: number): Ponto { const e = this.em(s); e.x += lado * Math.cos(e.rumo); e.z -= lado * Math.sin(e.rumo); return e; }

  /** Ponto da pista mais perto. Com a `dica` do quadro anterior, procura só na vizinhança. */
  projetar(x: number, z: number, dica = -1): Projecao {
    let melhor = Infinity, i = 0;
    const de = dica < 0 ? 0 : dica - 10, ate = dica < 0 ? this.n : dica + 11;
    for (let k = de; k < ate; k++) { const q = (k + this.n) % this.n, d = (this.x[q]! - x) ** 2 + (this.z[q]! - z) ** 2; if (d < melhor) { melhor = d; i = q; } }
    const r = this.rumo[i]!, dx = x - this.x[i]!, dz = z - this.z[i]!, frente = limitar(dx * Math.sin(r) + dz * Math.cos(r), -this.passo, this.passo);
    const s = this.volta(i * this.passo + frente), e = this.em(s);
    return { s, i, lado: (x - e.x) * Math.cos(e.rumo) - (z - e.z) * Math.sin(e.rumo) };
  }
  /** Distância do muro para cada lado; onde ficam os boxes, o muro abre. */
  muroEm(d: number, sinal: 1 | -1): number { return sinal === this.box.lado && d > this.box.ini - 20 && d < this.box.fim + 20 ? Math.max(this.muro, Math.abs(this.box.afastado) + 9) : this.muro; }
}
