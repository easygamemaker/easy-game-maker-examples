/** Pintura de cada carro, desenhada por código: base da equipe, faixas, número, nomes de patrocinadores inventados. */
import * as THREE from 'three';
import type { Equipe, EquipeId } from '../regras/equipes.ts';

/** Devem bater com `projetar` em arte/carro.py: 1 m vale 0.19 da textura. */
const M = 0.19, Z0 = -2.42;
const MARCAS: Readonly<Record<EquipeId, readonly [string, string, string]>> = {
  solaris: ['CAFEZAL', 'PNEUGIRO', 'RADIOMAR'], rubra: ['FERROLHO', 'PNEUGIRO', 'TRILHAR'], maralto: ['VENTOSUL', 'RADIOMAR', 'PNEUGIRO'],
  verdeluz: ['ERVA BOA', 'PNEUGIRO', 'VENTOSUL'], grafite: ['TRILHAR', 'FERROLHO', 'PNEUGIRO'], alvor: ['NUVEM CLARA', 'PNEUGIRO', 'CAFEZAL'] };
type C2D = CanvasRenderingContext2D;
const FONTE = (px: number): string => `italic 800 ${px}px "Saira Extra Condensed", "Arial Narrow", sans-serif`;

/** Faixas de um lado, em metros: x é o comprimento (0 atrás, 5,2 na frente) e y a altura. */
function lado(c: C2D, e: Equipe): void {
  const poli = (cor: string, ...p: readonly (readonly [number, number])[]): void => { c.fillStyle = cor; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };
  const d = e.detalhe;
  if (e.id === 'solaris') { for (let i = 0; i < 5; i++) poli(d, [0.95 + i * 0.13, 0], [1.02 + i * 0.13, 0], [1.42 + i * 0.13, 1.1], [1.35 + i * 0.13, 1.1]); poli(d, [1.7, 0], [3.1, 0], [3.6, 0.235], [1.8, 0.2]); poli(d, [4.2, 0], [5.2, 0], [5.2, 0.21], [4.5, 0.27]); }
  else if (e.id === 'rubra') { poli(d, [0.2, 0.62], [1.6, 0.86], [2, 1.1], [0.2, 1.1]); poli(d, [1.4, 0.13], [3.1, 0.2], [5.2, 0.24], [5.2, 0.19], [3.1, 0.12]); }
  else if (e.id === 'maralto') { for (let k = 0; k < 3; k++) { c.fillStyle = k === 1 ? '#f4f6fb' : d; c.beginPath(); for (let x = 0; x <= 5.3; x += 0.1) { const y = 0.17 + k * 0.045 + 0.1 * Math.sin(x * 1.9 + 0.7); c.lineTo(x, y); } for (let x = 5.3; x >= 0; x -= 0.1) { const y = 0.17 + k * 0.045 + 0.1 * Math.sin(x * 1.9 + 0.7) - 0.032; c.lineTo(x, y); } c.fill(); } poli(d, [0.2, 0.75], [1.3, 0.95], [1.5, 1.1], [0.2, 1.1]); }
  else if (e.id === 'verdeluz') { poli(d, [0, 0], [5.2, 0], [5.2, 0.2], [3.6, 0.3], [2.9, 0.27], [1.9, 0.18], [1.1, 0.44], [0, 0.5]); poli('#c9ef4a', [0, 0.5], [1.1, 0.44], [1.9, 0.18], [2.9, 0.27], [3.6, 0.3], [5.2, 0.2], [5.2, 0.215], [3.6, 0.325], [2.9, 0.295], [1.9, 0.21], [1.1, 0.475], [0, 0.535]); }
  else { poli(d, [1.2, 0], [1.75, 0], [2.3, 1.1], [1.75, 1.1]); poli(d, [3.9, 0], [4.05, 0], [4.3, 0.6], [4.15, 0.6]); }
}
function escrever(c: C2D, t: string, x: number, y: number, alto: number, largo: number, cor: string, espelha: boolean, contorno?: string): void {
  c.save(); c.translate(x, y); c.scale(espelha ? -0.01 : 0.01, -0.01); c.font = FONTE(alto * 135); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (contorno) { c.lineWidth = alto * 18; c.lineJoin = 'round'; c.strokeStyle = contorno; c.strokeText(t, 0, 0, largo * 100); }
  c.fillStyle = cor; c.fillText(t, 0, alto * 6, largo * 100); c.restore();
}
export function pintar(e: Equipe, numero: number, tamanho: number): THREE.CanvasTexture {
  const tela = document.createElement('canvas'); tela.width = tela.height = tamanho; const c = tela.getContext('2d')!, marcas = MARCAS[e.id], n = String(numero);
  c.fillStyle = e.cor; c.fillRect(0, 0, tamanho, tamanho);
  /** Prende o desenho a uma região e passa a medir em metros, com y para cima. */
  const area = (u: number, v: number, lu: number, lv: number, ex: number, ey: number, f: () => void): void => { c.save(); c.scale(tamanho, tamanho); c.beginPath(); c.rect(u, 1 - v - lv, lu, lv); c.clip(); c.translate(u, 1 - v); c.scale(ex, -ey); f(); c.restore(); };
  for (const esquerda of [true, false]) area(0, esquerda ? 0 : 0.21, 1, 0.205, M, M, () => {
    lado(c, e);
    escrever(c, marcas[0], 2.35, 0.385, 0.2, 0.95, e.tinta, esquerda); escrever(c, n, 1.36, 0.72, 0.29, 0.4, e.tinta, esquerda, e.cor); escrever(c, marcas[1], 3.62, 0.36, 0.1, 0.55, e.tinta, esquerda); escrever(c, marcas[2], 4.95, 0.17, 0.06, 0.24, e.tinta, esquerda); });
  // De cima: faixa no bico e número lido por quem vem de frente.
  area(0, 0.42, 0.99, 0.375, M, M * 0.98, () => {
    c.fillStyle = e.detalhe; if (e.id === 'solaris' || e.id === 'verdeluz') { c.fillRect(3.3, 0.975, 2, 0.05); c.fillRect(3.3, 0.93, 2, 0.015); c.fillRect(3.3, 1.055, 2, 0.015); } else if (e.id === 'rubra') { c.beginPath(); c.moveTo(3.2, 1); c.lineTo(5.3, 0.86); c.lineTo(5.3, 1.14); c.fill(); } else { c.fillRect(3.2, 0.94, 2.1, 0.03); c.fillRect(3.2, 1.03, 2.1, 0.03); }
    // As abas da asa dianteira.
    c.fillStyle = e.detalhe; c.fillRect(4.6, 0, 0.7, 0.3); c.fillRect(4.6, 1.7, 0.7, 0.3); c.fillStyle = e.cor; c.fillRect(4.6, 0.22, 0.7, 0.03); c.fillRect(4.6, 1.75, 0.7, 0.03);
    c.save(); c.translate(4.42, 1); c.rotate(Math.PI / 2); c.scale(0.01, 0.01); c.font = FONTE(26); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = e.cor; c.strokeText(n, 0, 0, 20); c.fillStyle = e.tinta; c.fillText(n, 0, 1, 20); c.restore(); });
  // Atrás: o painel da asa leva o nome da equipe.
  area(0.02, 0.8, 0.365, 0.2, M, M * 0.95, () => { c.fillStyle = e.detalhe; c.fillRect(0.45, 0.82, 0.13, 0.3); c.fillRect(1.32, 0.82, 0.13, 0.3); escrever(c, e.nome.toUpperCase(), 0.95, 0.937, 0.155, 0.7, e.tinta, false); });
  area(0.42, 0.8, 0.37, 0.2, M, M * 0.95, () => { escrever(c, marcas[0], 0.95, 0.937, 0.14, 0.7, e.tinta, false); });
  // Capacete, uma cor por piloto.
  const [base, faixa] = numero % 2 ? ['#f1f0ea', e.cor] : [e.detalhe, '#f1f0ea']; c.fillStyle = base; c.fillRect(tamanho * 0.85, 0, tamanho * 0.105, tamanho * 0.2);
  c.fillStyle = faixa; c.fillRect(tamanho * 0.85, tamanho * 0.077, tamanho * 0.105, tamanho * 0.009); c.fillRect(tamanho * 0.85, tamanho * 0.112, tamanho * 0.105, tamanho * 0.012);
  // Amostras lisas: branco para as peças de cor própria e a cor de detalhe.
  c.fillStyle = '#fff'; c.fillRect(tamanho * 0.957, tamanho * 0.031, tamanho * 0.05, tamanho * 0.2); c.fillStyle = e.detalhe; c.fillRect(tamanho * 0.957, 0, tamanho * 0.05, tamanho * 0.03);
  const t = new THREE.CanvasTexture(tela); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
