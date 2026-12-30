/** As garagens das equipes por dentro e por fora: painéis, luzes, pneus, ferramentas, o braço que segura a mangueira e o posto no muro. */
import * as THREE from 'three';
import { EQUIPES } from '../regras/equipes.ts';
import { barra, caixa, juntar } from './malha.ts';

export interface Lugar { /** Centro da garagem na fachada. */ readonly x: number; readonly y: number; readonly z: number; readonly lado: 1 | -1 }
export interface Obra { /** Recebe luz do sol. */ readonly fora: THREE.BufferGeometry; /** Tem a luz da garagem já pintada. */ readonly dentro: THREE.BufferGeometry; readonly letreiros: THREE.BufferGeometry; readonly folha: THREE.CanvasTexture }
const LINHA = 128, FUNDO = 6.6, ALTO = 3.5, MEIA = 10.6;

/** Clareia perto das lâmpadas do teto e escurece nos cantos, por vértice. */
function iluminar(g: THREE.BufferGeometry, l: Lugar): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const fundo = Math.abs(p.getX(i) - l.x), alto = p.getY(i) - l.y, cima = n.getY(i), k = (0.5 + 0.2 * (alto / ALTO) + 0.32 * Math.max(0, cima) - 0.2 * Math.max(0, -cima)) * (0.72 + 0.28 * Math.min(1, fundo / 3)) * (0.86 + 0.14 * Math.abs(n.getX(i)));
    c.setXYZ(i, c.getX(i) * k * 0.62, c.getY(i) * k * 0.66, c.getZ(i) * k * 0.74);
  }
  return g;
}
/** Placa em pé virada para a pista, com a faixa `k` da folha de nomes. */
function letreiro(l: Lugar, fundo: number, y: number, z: number, larg: number, alto: number, k: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(larg, alto).rotateY(-l.lado * Math.PI / 2).translate(l.x + l.lado * fundo, l.y + y, l.z + z), uv = g.getAttribute('uv'), n = EQUIPES.length;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / n); return g.toNonIndexed();
}
function folhaDeNomes(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = LINHA * EQUIPES.length; const p = c.getContext('2d')!; p.textBaseline = 'middle'; p.font = 'italic 800 92px "Saira Extra Condensed", sans-serif';
  EQUIPES.forEach((e, k) => { p.fillStyle = e.cor; p.fillRect(0, k * LINHA, 1024, LINHA); p.fillStyle = e.detalhe; p.fillRect(0, k * LINHA + LINHA - 12, 1024, 12); for (let i = 0; i < 5; i++) { p.beginPath(); p.moveTo(820 + i * 34, k * LINHA); p.lineTo(838 + i * 34, k * LINHA); p.lineTo(798 + i * 34, (k + 1) * LINHA - 12); p.lineTo(780 + i * 34, (k + 1) * LINHA - 12); p.fill(); } p.fillStyle = e.tinta; p.fillText(e.nome.toUpperCase(), 44, k * LINHA + 62); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function pneu(x: number, y: number, z: number, larg: number, cor: string): THREE.BufferGeometry[] {
  const disco = (r: number, h: number, c: string): THREE.BufferGeometry => { const g = barra([x - h / 2, y, z], [x + h / 2, y, z], r, c); return g; };
  return [disco(0.36, larg, '#1c1d20'), disco(0.27, larg + 0.012, cor), disco(0.245, larg + 0.02, '#24262b'), disco(0.07, larg + 0.05, '#9aa0a8')];
}
export function garagens(lugares: readonly Lugar[], muro: number, leve: boolean): Obra {
  const fora: THREE.BufferGeometry[] = [], dentro: THREE.BufferGeometry[] = [], letreiros: THREE.BufferGeometry[] = [];
  lugares.forEach((l, k) => {
    const e = EQUIPES[k]!, s = l.lado, X = (f: number): number => l.x + s * f, Y = (y: number): number => l.y + y, Z = (z: number): number => l.z + z, meu: THREE.BufferGeometry[] = [];
    const cx = (lista: THREE.BufferGeometry[], f: number, y: number, z: number, lf: number, ly: number, lz: number, cor: string): void => { lista.push(caixa(lf, ly, lz, X(f), Y(y), Z(z), cor)); };
    // Casca: pilares das portas, viga, teto, paredes, piso claro com faixas.
    for (const z of [-10.5, -3.6, 3.6, 10.5]) { cx(fora, 0, 1.75, z, 0.45, 3.5, 0.5, '#d9dbdd'); cx(fora, -0.24, 0.6, z, 0.06, 1.2, 0.5, e.cor); }
    cx(fora, 0, 4.05, 0, 0.45, 1.1, 21.6, '#eceded'); cx(fora, 0.05, 3.44, 0, 0.3, 0.12, 21.4, '#2b2f36');
    cx(meu, FUNDO / 2, ALTO + 0.05, 0, FUNDO, 0.1, 21.4, '#cfd3d8'); cx(meu, FUNDO, ALTO / 2, 0, 0.12, ALTO, 21.4, '#e9ecef'); for (const z of [-MEIA, MEIA]) cx(meu, FUNDO / 2, ALTO / 2, z, FUNDO, ALTO, 0.12, '#dfe3e7');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) cx(meu, (i + 0.5) * FUNDO / 3, 0.015, (j - 2.5) * 3.56, FUNDO / 3, 0.02, 3.56, '#a9afb7');
    cx(meu, 0.35, 0.03, 0, 0.14, 0.012, 21, e.cor); cx(meu, FUNDO - 0.08, 0.45, 0, 0.06, 0.9, 21.2, e.cor); cx(meu, FUNDO - 0.1, 0.94, 0, 0.06, 0.07, 21.2, e.detalhe);
    // Lâmpadas em linha, mais fortes que o branco para o brilho da câmera pegar.
    for (const f of [1.5, 3.4, 5.3]) for (let j = -2; j <= 2; j++) { const g = caixa(0.14, 0.05, 2.9, X(f), Y(ALTO - 0.04), Z(j * 4), '#ffffff'), c = g.getAttribute('color') as THREE.BufferAttribute; for (let i = 0; i < c.count; i++) c.setXYZ(i, 1.5, 1.6, 1.8); dentro.push(g); }
    // Divisórias, armários de gavetas, bancada com telas.
    for (const z of [-3.6, 3.6]) cx(meu, FUNDO - 1.5, 1.1, z, 3, 2.2, 0.08, '#c9ced4');
    for (const z of [-9, -7.9, -6.8, -5.7, 5.7, 6.8, 7.9, 9]) { cx(meu, FUNDO - 0.42, 0.52, z, 0.6, 0.98, 1, '#2a2e35'); for (let g = 0; g < 4; g++) cx(meu, FUNDO - 0.73, 0.18 + g * 0.23, z, 0.03, 0.19, 0.92, g % 2 ? e.cor : '#3b414a'); cx(meu, FUNDO - 0.42, 1.03, z, 0.64, 0.04, 1.02, '#8d949d'); }
    for (const z of [-1.9, 0, 1.9]) { cx(meu, FUNDO - 0.5, 0.95, z, 0.7, 0.06, 1.7, '#3a3f47'); cx(dentro, FUNDO - 0.3, 1.75, z, 0.06, 0.62, 1.15, '#12161c'); for (let i = 0; i < (leve ? 0 : 7); i++) cx(dentro, FUNDO - 0.34, 1.56 + ((i * 5 + k * 3) % 7) * 0.055, z - 0.45 + i * 0.15, 0.01, 0.035 + ((i * 3) % 4) * 0.04, 0.1, ['#3be0a0', '#5ab4ff', '#ffd23f'][i % 3]!); }
    // Estantes de pneus nas laterais.
    const tons = ['#d8261c', '#f2c21a', '#eceded'];
    for (const [j, z] of [-9.6, 9.6].entries()) { for (const y of [0.03, 0.88, 1.73]) cx(meu, 2.3, y, z, 2.9, 0.05, 0.9, '#4a5059'); for (const f of [0.86, 3.74]) cx(meu, f, 1.2, z, 0.06, 2.4, 0.9, '#4a5059'); for (let a = 0; a < 3; a++) for (let i = 0; i < 4; i++) meu.push(...pneu(X(1.25 + i * 0.7), Y(0.43 + a * 0.85), Z(z), 0.36, tons[(a + j) % 3]!).map((g) => g.translate(-X(1.25 + i * 0.7), 0, -Z(z)).rotateY(Math.PI / 2).translate(X(1.25 + i * 0.7), 0, Z(z)))); }
    for (const [f, z] of [[1.1, -7], [1.1, 7]] as const) for (let i = 0; i < 4; i++) meu.push(...pneu(0, 0, 0, 0.36, tons[i % 2]!).map((g) => g.rotateZ(Math.PI / 2).translate(X(f), Y(0.2 + i * 0.38), Z(z))));
    // Carrinho de combustível e o braço suspenso de onde desce a mangueira.
    cx(meu, 1, 0.75, -2.3, 0.9, 1.2, 1.1, '#7d858f'); cx(meu, 1, 1.4, -2.3, 0.7, 0.12, 0.9, '#e8eaec'); cx(meu, 0.5, 0.95, -2.3, 0.03, 0.3, 1.0, '#c8281e');
    fora.push(barra([X(0.1), Y(3.3), Z(-0.42)], [X(-1.75), Y(2.95), Z(-0.42)], 0.05, '#c3c8ce'), barra([X(-0.3), Y(4.1), Z(-0.42)], [X(-1.5), Y(3), Z(-0.42)], 0.025, '#c3c8ce')); cx(fora, -1.65, 2.86, -0.42, 0.34, 0.2, 0.3, e.cor);
    // Mangueiras de ar pelo chão, da porta até cada canto do carro.
    for (const z of [2.6, -2.5]) for (let i = 0; i < 5; i++) { const w = (u: number): [number, number, number] => [X(-0.2 - u * 3), Y(0.03), Z(z + Math.sin(u * 5 + z) * 0.28 * u)]; fora.push(barra(w(i / 5), w((i + 1) / 5), 0.014, '#e2b21c')); }
    letreiros.push(letreiro(l, -0.235, 4.05, 0, 8, 1, k), letreiro(l, FUNDO - 0.09, 2.62, 0, 6.6, 0.82, k), letreiro(l, FUNDO - 0.09, 2.62, -7.2, 5, 0.62, k), letreiro(l, FUNDO - 0.09, 2.62, 7.2, 5, 0.62, k));
    dentro.push(...meu.map((g) => iluminar(g, l)));
    // Posto no muro: cobertura, bancada e telas viradas para quem trabalha.
    const M = muro - s * 0.2, c = (y: number, f: number, z: number, lf: number, ly: number, lz: number, cor: string): void => { fora.push(caixa(lf, ly, lz, M + s * f, Y(y), Z(z), cor)); };
    c(2.75, 0.75, 0, 1.9, 0.1, 4.6, e.cor); c(2.66, 0.75, 0, 1.8, 0.08, 4.5, '#1d2026'); for (const z of [-2.1, 2.1]) c(1.4, 0.1, z, 0.1, 2.7, 0.1, '#2b2f36'); c(1.2, 0.35, 0, 0.5, 0.06, 4.2, '#2b2f36'); for (const z of [-1.5, -0.5, 0.5, 1.5]) { c(0.45, 1.05, z, 0.36, 0.06, 0.36, '#17191d'); c(0.22, 1.05, z, 0.06, 0.44, 0.06, '#8d949d'); dentro.push(caixa(0.04, 0.42, 0.8, M + s * 0.18, Y(1.78), Z(z), '#0f1a26'), caixa(0.01, 0.05, 0.6, M + s * 0.21, Y(1.68 + (z + 1.5) * 0.06), Z(z), '#5ab4ff'), caixa(0.01, 0.04, 0.4, M + s * 0.21, Y(1.88), Z(z), '#3be0a0')); }
  });
  return { fora: juntar(fora), dentro: juntar(dentro), letreiros: juntar(letreiros), folha: folhaDeNomes() };
}
