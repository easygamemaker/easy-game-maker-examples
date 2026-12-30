/** O circuito em volumes simples: asfalto, zebras, muros, terreno, boxes, arquibancada e a paisagem de cada lugar. */
import * as THREE from 'three';
import { sorteio, suave } from '../regras/comum.ts';
import { EQUIPES } from '../regras/equipes.ts';
import type { Pista } from '../regras/pista.ts';
import { RECUO_DA_VAGA } from '../regras/piloto.ts';
import type { Tracado } from '../regras/tracado.ts';
import type { Vaga } from './equipe3d.ts';
import { Arvores, type Arvore } from './arvores.ts';
import { Capim } from './capim.ts';
import { arquibancada, publico } from './arquibancada.ts';
import { Longe } from './ceu.ts';
import { VAO, cidade, concreto } from './cidade.ts';
import { areia, coqueiros, litoral } from './litoral.ts';
import type { Lugar } from './lugar.ts';
import { palmeira } from './palmeiras.ts';
import { CLIMA } from './clima3d.ts';
import { garagens } from './garagem3d.ts';
import { barra, caixa, desenhar, juntar } from './malha.ts';
import { placas } from './placas.ts';
import { asfalto, grama, tex } from './texturas.ts';

const TEMA = {
  serra: { chao: '#ffffff', piso: '#a39c98', zebra: '#b81f1c', muro: '#c9c8c2', nuvem: '#fff1dc', nuvens: 0.8, ceu: ['#123f8c', '#5f93c9', '#eeddc2'], longe: ['#8fa3b8', '#7d93a0'] },
  litoral: { chao: '#e9efc4', piso: '#b9b4ae', zebra: '#1c6fb5', muro: '#e4e2da', nuvem: '#ffffff', nuvens: 0.7, ceu: ['#1a5fb4', '#6fb0e0', '#dcebf2'], longe: ['#8fb2c6', '#86a8b6'] },
  cidade: { chao: '#8d95a3', piso: '#8f929c', zebra: '#d3a51c', muro: '#b9bcc2', nuvem: '#3a4058', nuvens: 0.35, ceu: ['#05070e', '#0d1220', '#2e2a34'], longe: null },
} as const;
type Lado = (s: number) => number;

export class Pista3D {
  readonly grupo = new THREE.Group(); readonly vagas: readonly Vaga[]; private readonly luzes: THREE.InstancedMesh; private readonly cor = new THREE.Color(); private arvores: Arvores | null = null; private readonly capim: Capim | null; private readonly longe: Longe;
  private readonly acaso = sorteio(99); private readonly brilha: readonly (readonly [THREE.MeshStandardMaterial, number])[];
  constructor(readonly pista: Pista, tracado: Tracado, private readonly sombra: boolean, private readonly r: THREE.WebGLRenderer, private readonly nivel: 'leve' | 'modesta' | 'plena', sol: THREE.Vector3) {
    const p = pista, L = p.comprimento, m = p.largura / 2, t = TEMA[p.dados.id], b = p.box;
    const urbano = p.dados.id === 'cidade', piso = asfalto(t.piso, urbano ? VAO : 0), verde = urbano ? concreto(t.chao) : p.dados.id === 'litoral' ? areia(true) : grama(t.chao, true);
    this.terreno(urbano ? concreto('#6d727b') : p.dados.id === 'litoral' ? areia() : grama(t.chao, false));
    this.fita(0, L, () => p.muro + 1.5, () => m - 0.1, -0.03, verde, 3); this.fita(0, L, () => -m + 0.1, () => -p.muro - 1.5, -0.03, verde, 3);
    // O trilho de borracha escurece por onde os carros passam.
    this.fita(0, L, () => m, () => -m, 0, piso, 4, 10, (s, lado) => 1 - 0.36 * Math.exp(-(((lado - tracado.lado(s)) / 1.9) ** 2)));
    const linha = new THREE.MeshStandardMaterial({ color: '#e9e9e4', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.fita(0, L, () => m - 0.1, () => m - 0.28, 0.006, linha, 1); this.fita(0, L, () => -m + 0.28, () => -m + 0.1, 0.006, linha, 1);
    const zebra = new THREE.MeshStandardMaterial({ map: desenhar(64, (c, n) => { c.fillStyle = '#ecebe6'; c.fillRect(0, 0, n, n); c.fillStyle = t.zebra; c.fillRect(0, 0, n, n / 2); const x = c.createLinearGradient(0, 0, n, 0); x.addColorStop(0, 'rgba(20,18,16,.5)'); x.addColorStop(0.25, 'rgba(20,18,16,0)'); x.addColorStop(0.8, 'rgba(20,18,16,0)'); x.addColorStop(1, 'rgba(20,18,16,.45)'); c.fillStyle = x; c.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(20,18,16,${this.acaso() * 0.2})`; c.fillRect(this.acaso() * n, this.acaso() * n, 1, 2 + this.acaso() * 9); } }), roughness: 0.55 });
    for (const [de, ate, lado] of this.curvas()) this.fita(de, ate, () => (lado > 0 ? m + 1.3 : -m), () => (lado > 0 ? m : -m - 1.3), 0.025, zebra, 1.3, 1, undefined, 2.4);
    const faixa = (cor: string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: desenhar(128, (c, n) => { c.fillStyle = t.muro; c.fillRect(0, 0, n, n); c.fillStyle = cor; c.fillRect(0, 0, n, n * 0.24); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, n * 0.97, n, 4); c.fillRect(0, 0, 3, n); }), roughness: 0.75, side: THREE.DoubleSide });
    const muro = new THREE.MeshStandardMaterial({ map: placas(t.muro), roughness: 0.6, side: THREE.DoubleSide });
    // Na frente das garagens não há muro.
    for (const l of [1, -1] as const) { const [de, ate] = l === b.lado ? [b.vaga(5) + 14, L + b.vaga(0) - 14] : [0, L]; this.parede(de, ate, (s) => l * (p.muroEm(p.diferenca(s, 0), l) + 0.1), 1.1, muro); }
    this.boxes(piso, linha, faixa('#20242b'));
    this.vagas = EQUIPES.map((_, k) => { const w = p.mundo(b.vaga(k), b.afastado + b.lado * RECUO_DA_VAGA); return { x: w.x, y: w.y, z: w.z, rumo: w.rumo, garagem: b.lado }; });
    this.luzes = this.portico(); this.chegada(linha); this.arquibancadas(); this.paisagem();
    this.capim = nivel === 'leve' || p.dados.id === 'cidade' ? null : new Capim(this.grupo, p, nivel === 'plena', t.chao); this.longe = new Longe(this.grupo, t.longe, t.nuvem, t.nuvens, t.ceu, sol, p.dados.id === 'cidade', p.dados.id === 'litoral' ? 150 : 0, nivel === 'leve'); this.brilha = [[linha, 0.7], [zebra, 0.55], [muro, 0.6]];
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material, projeta = false, recebe = true): THREE.Mesh { const o = new THREE.Mesh(g, m); o.castShadow = projeta && this.sombra; o.receiveShadow = recebe && this.sombra; o.matrixAutoUpdate = false; this.grupo.add(o); return o; }
  /** A cada quadro: o que acompanha a câmera e o carro. */
  passar(dt: number, olho: THREE.Vector3, s: number): void { this.arvores?.passar(olho.x, olho.z); this.capim?.passar(s); this.longe.passar(dt, olho); for (const [m, r] of this.brilha) m.roughness = r * (1 - 0.65 * Math.min(1, CLIMA.uAgua.value * 1.6)); }
  /** Faixa deitada que acompanha a pista, em pedaços para o desenhista pular o que está fora da tela. */
  private fita(de: number, ate: number, esq: Lado, dir: Lado, y: number, m: THREE.Material, uv: number, divisoes = 1, cor?: (s: number, lado: number) => number, uvS = uv): void {
    const p = this.pista;
    for (let ini = de; ini < ate - 0.01; ini += 400) {
      const fim = Math.min(ate, ini + 400), n = Math.max(1, Math.ceil((fim - ini) / 4)), pos: number[] = [], u: number[] = [], c: number[] = [], idx: number[] = [], k = divisoes + 1;
      for (let i = 0; i <= n; i++) {
        const s = ini + ((fim - ini) * i) / n, e = p.em(s), a = esq(s), z = dir(s);
        for (let j = 0; j < k; j++) { const l = a + ((z - a) * j) / divisoes; pos.push(e.x + l * Math.cos(e.rumo), e.y + y, e.z - l * Math.sin(e.rumo)); u.push(l / uv, s / uvS); const q = cor?.(s, l) ?? 1; c.push(q, q, q); }
        if (i) for (let j = 0; j < divisoes; j++) { const q = (i - 1) * k + j; idx.push(q, q + k, q + 1, q + 1, q + k, q + k + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
      if (g.getAttribute('normal').getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!]; g.setIndex(idx); g.computeVertexNormals(); }
      this.add(g, m);
    }
  }
  private parede(de: number, ate: number, lado: Lado, alto: number, m: THREE.Material): void {
    const p = this.pista;
    for (let ini = de; ini < ate - 0.01; ini += 400) {
      const fim = Math.min(ate, ini + 400), n = Math.ceil((fim - ini) / 4), pos: number[] = [], u: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) { const s = ini + ((fim - ini) * i) / n, w = p.mundo(s, lado(s)); pos.push(w.x, w.y - 0.3, w.z, w.x, w.y + alto, w.z); u.push(Math.sign(lado(s)) * s / 40, 0, Math.sign(lado(s)) * s / 40, 1); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); this.add(g, m, true);
    }
  }
  /** Trechos com zebra: por dentro das curvas e na saída delas. */
  private curvas(): (readonly [number, number, 1 | -1])[] {
    const p = this.pista, r: (readonly [number, number, 1 | -1])[] = []; let ini = -1, sinal = 0;
    for (let i = 0; i <= p.n; i++) { const c = p.curva[i % p.n]!, s = Math.abs(c) > 0.006 ? Math.sign(c) : 0; if (s === sinal) continue; if (sinal && ini >= 0) { const a = ini * p.passo, b = i * p.passo; r.push([a - 6, b + 6, sinal as 1 | -1], [b - 4, b + 38, -sinal as 1 | -1], [a - 30, a + 2, -sinal as 1 | -1]); } sinal = s; ini = i; }
    return r;
  }
  private altura(x: number, z: number): { y: number; perto: number } {
    const p = this.pista; let soma = 0, pesos = 0, perto = Infinity;
    for (let i = 0; i < p.n; i += 5) { const d = (p.x[i]! - x) ** 2 + (p.z[i]! - z) ** 2; if (d < perto) perto = d; const w = 1 / (d * d + 1); soma += p.y[i]! * w; pesos += w; }
    perto = Math.sqrt(perto); const id = p.dados.id, onda = Math.sin(x * 0.011 + 1) * Math.cos(z * 0.009) + 0.5 * Math.sin(x * 0.027 + z * 0.02), longe = suave(45, 420, perto);
    const morro = id === 'serra' ? longe * (34 + 46 * onda) + suave(300, 900, perto) * 90 : id === 'litoral' ? -suave(26, 118, perto) * 15 + suave(40, 90, perto) * (1 - suave(100, 180, perto)) * 2.6 * onda : 0;
    return { y: soma / pesos - 0.35 + morro, perto };
  }
  private terreno(m: THREE.Material): void {
    const p = this.pista, x0 = Math.min(...p.x) - 700, x1 = Math.max(...p.x) + 700, z0 = Math.min(...p.z) - 700, z1 = Math.max(...p.z) + 700, malha = this.nivel === 'leve' ? 30 : 15, nx = Math.ceil((x1 - x0) / malha), nz = Math.ceil((z1 - z0) / malha);
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), a = g.getAttribute('position'), u = g.getAttribute('uv');
    for (let i = 0; i < a.count; i++) { a.setY(i, this.altura(a.getX(i), a.getZ(i)).y); u.setXY(i, a.getX(i) / 3, a.getZ(i) / 3); }
    g.computeVertexNormals(); this.add(g, m);
  }
  private boxes(piso: THREE.Material, linha: THREE.Material, muro: THREE.Material): void {
    const p = this.pista, b = p.box, l = b.lado, borda: Lado = (s) => Math.abs(b.desvio(s)) + (s > b.muroIni - 30 && s < b.muroFim + 30 ? 8.8 * suave(b.muroIni - 30, b.muroIni + 20, s) * (1 - suave(b.muroFim - 20, b.muroFim + 30, s)) : 0) + 3.2, dentro: Lado = (s) => Math.max(p.largura / 2 - 0.3, Math.abs(b.desvio(s)) - 5), fora: Lado = (s) => Math.max(dentro(s) + 0.1, borda(s));
    const larg = (f: Lado, g: Lado): [Lado, Lado] => (l > 0 ? [f, g] : [(s) => -g(s), (s) => -f(s)]);
    this.fita(b.ini + 10, b.fim - 10, ...larg(fora, dentro), 0.012, piso, 4);
    const via = (de: number): Lado => (s) => l * (Math.abs(b.desvio(s)) + de);
    for (const o of [-3.4, 3.1]) this.fita(b.limiteIni, b.limiteFim, via(o + 0.07), via(o - 0.07), 0.03, linha, 1);
    this.parede(b.muroIni, b.muroFim, () => b.muro, 1.05, muro);
    const marca: THREE.BufferGeometry[] = [], casa: THREE.BufferGeometry[] = [];
    // As vagas e a fachada das garagens; a reta é plana e corre para +Z.
    EQUIPES.forEach((_, k) => {
      const z = b.vaga(k), x = b.afastado + l * RECUO_DA_VAGA, g = b.afastado + l * 9.4;
      for (const s of [1, -1]) marca.push(caixa(0.1, 0.01, 5.8, x + s * 1.3, 0.035, z, '#f2c21a')); marca.push(caixa(2.7, 0.01, 0.12, x, 0.035, z + 2.95, '#f2c21a'));
      casa.push(caixa(9, 0.3, 22, g + l * 4.4, 4.7, z, '#8f9499'), caixa(0.3, 4.6, 22, g + l * 8.6, 2.3, z, '#50555c'));
    });
    casa.push(caixa(9, 7, 150, b.afastado + l * 16.5, 8.2, b.vaga(2.5), '#c4c9ce'), caixa(0.2, 1.6, 146, b.afastado + l * 11.9, 7.4, b.vaga(2.5), '#27333f'), caixa(0.2, 1.6, 146, b.afastado + l * 11.9, 10, b.vaga(2.5), '#27333f'));
    const y = p.em(0).y, cor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    for (const [g, pr] of [[marca, false], [casa, true]] as const) this.add(juntar(g).translate(0, y, 0), cor, pr);
    const o = garagens(EQUIPES.map((_, k) => ({ x: b.afastado + l * 9.4, y, z: b.vaga(k), lado: l })), b.muro, this.nivel === 'leve'); this.add(o.fora, cor, true);
    this.add(o.dentro, new THREE.MeshBasicMaterial({ vertexColors: true }), false, false); this.add(o.letreiros, new THREE.MeshBasicMaterial({ map: o.folha, color: '#9c9c9c' }), false, false);
  }
  private portico(): THREE.InstancedMesh {
    const p = this.pista, m = p.largura / 2 + 2.4, e = p.em(4), g = juntar([barra([m, 0, 4], [m, 6.6, 4], 0.16, '#3a3f47'), barra([-m, 0, 4], [-m, 6.6, 4], 0.16, '#3a3f47'), caixa(m * 2 + 0.5, 0.9, 0.5, 0, 6.6, 4, '#20242b'), caixa(4.6, 0.85, 0.3, 0, 5.7, 3.8, '#101216')]).translate(0, e.y, 0);
    this.add(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), true);
    const l = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 5), o = new THREE.Matrix4();
    for (let i = 0; i < 5; i++) { l.setMatrixAt(i, o.makeTranslation((2 - i) * 0.85, e.y + 5.7, 3.6)); l.setColorAt(i, this.cor.set('#2a0c0a')); }
    l.computeBoundingSphere(); this.grupo.add(l); return l;
  }
  acender(n: number): void { for (let i = 0; i < 5; i++) this.luzes.setColorAt(i, i < n ? this.cor.setRGB(5, 0.15, 0.08) : this.cor.set('#2a0c0a')); this.luzes.instanceColor!.needsUpdate = true; }
  private chegada(linha: THREE.Material): void {
    const p = this.pista, y = p.em(0).y, w = p.largura, xadrez = new THREE.MeshStandardMaterial({ roughness: 0.8, map: desenhar(64, (c, n) => { c.fillStyle = '#eee'; c.fillRect(0, 0, n, n); c.fillStyle = '#16181c'; c.fillRect(0, 0, n / 2, n / 2); c.fillRect(n / 2, n / 2, n / 2, n / 2); }, [w, 2]), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.add(new THREE.PlaneGeometry(w, 1.6).rotateX(-Math.PI / 2).translate(0, y + 0.012, 0.9), xadrez);
    const g: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 12; k++) { const x = k % 2 ? -2.7 : 2.7, z = -8 - k * 8 + 2.95; g.push(caixa(2.3, 0.012, 0.14, x, 0.008, z, '#fff'), caixa(0.12, 0.012, 0.9, x + 1.1, 0.008, z - 0.45, '#fff'), caixa(0.12, 0.012, 0.9, x - 1.1, 0.008, z - 0.45, '#fff')); }
    this.add(juntar(g).translate(0, y, 0), linha);
  }
  private arquibancadas(): void {
    const p = this.pista, l = -p.box.lado as 1 | -1, y = p.em(0).y, partes = [-2, -1, 0, 1, 2, 3].map((k) => arquibancada(l * (p.muro + 6), l, k * 62 + 20, EQUIPES[(k + 6) % 6]!.cor, this.acaso));
    this.add(juntar(partes.map((a) => a.gente)).translate(0, y, 0), publico(tex('publico'))); this.add(juntar(partes.map((a) => a.obra)).translate(0, y, 0), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }), true);
  }
  private paisagem(): void {
    const p = this.pista, id = p.dados.id, leve = this.nivel === 'leve', l: Lugar = { pista: p, grupo: this.grupo, acaso: this.acaso, leve, sombra: this.sombra, altura: (x, z) => this.altura(x, z), por: (g, m, projeta, recebe) => this.add(g, m, projeta, recebe) };
    if (id === 'serra') this.arvores = new Arvores(this.r, this.grupo, this.bosque(Math.min(...p.x) - 420, Math.max(...p.x) + 420, Math.min(...p.z) - 420, Math.max(...p.z) + 420), this.sombra, leve);
    else if (id === 'litoral') { litoral(l); this.arvores = new Arvores(this.r, this.grupo, coqueiros(l), this.sombra, leve, palmeira(7)); } else cidade(l);
  }
  /** Uma fila de árvores perto do muro e bosques espalhados pelos morros. */
  private bosque(x0: number, x1: number, z0: number, z1: number): Arvore[] {
    const p = this.pista, r: Arvore[] = [], cores = ['#ffffff', '#e6f0c4', '#f4e7a8', '#d9f2c8', '#ffd98a', '#ffb765'], a = this.acaso;
    const tenta = (x: number, z: number, folga: number, menor: number): void => {
      const h = this.altura(x, z), reta = Math.abs(p.diferenca(p.projetar(x, z).s, 0)) < 330; if (h.perto < p.muro + (reta ? 46 : folga)) return;
      const c = new THREE.Color(cores[Math.floor(a() ** 1.5 * cores.length)]).multiplyScalar(1.15 + a() * 0.45); r.push({ x, y: h.y - 0.25, z, giro: a() * 6.3, escala: menor + a() * 0.55, cor: c }); };
    for (let s = 0; s < p.comprimento; s += 7) for (const l of [1, -1]) if (a() < 0.62) { const w = p.mundo(s + a() * 7, l * (p.muro + 6 + a() * 16)); tenta(w.x, w.z, 4.5, 0.75); }
    for (let i = 0; i < 1500; i++) { const x = x0 + a() * (x1 - x0), z = z0 + a() * (z1 - z0); if (Math.sin(x * 0.013) + Math.cos(z * 0.011 + 1) + a() > 0.2) tenta(x, z, 8, 0.85); }
    return r;
  }
  soltar(): void { this.arvores?.soltar(); this.capim?.soltar(); this.longe.soltar(); this.grupo.removeFromParent(); const vistos = new Set<{ dispose(): void }>(); this.grupo.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; if (o instanceof THREE.InstancedMesh) o.dispose(); vistos.add(o.geometry); const m = o.material as THREE.MeshStandardMaterial; vistos.add(m); if (m.map && !m.map.userData.fixa) vistos.add(m.map); }); for (const v of vistos) v.dispose(); }
}
