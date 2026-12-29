import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Paleta, Superficie } from './materiais.ts';

/** Peças de construção: tudo que usa o mesmo material vira uma malha só. */
export type Trio = readonly [number, number, number];
export interface Extra {
  readonly cor?: string;
  readonly giro?: Trio;
  /** Peça miúda: não faz sombra. */
  readonly detalhe?: boolean;
}

export const PINTURAS = ['#b7c4b4', '#c9a57c', '#8fb0b8', '#c98f7c', '#cfc7b2', '#a9b88f', '#b8a6bb', '#d0b46a'] as const;

export class Obra {
  readonly pecas = new Map<string, THREE.BufferGeometry[]>();

  forma(superficie: Superficie, geometria: THREE.BufferGeometry, lugar: Trio, { cor = '#ffffff', giro = [0, 0, 0], detalhe = false }: Extra = {}): void {
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...lugar), new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)), new THREE.Vector3(1, 1, 1)));
    const c = new THREE.Color(cor);
    const n = g.getAttribute('position').count;
    const cores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(cores, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    const chave = `${superficie}/${detalhe ? 1 : 0}`;
    this.pecas.set(chave, [...(this.pecas.get(chave) ?? []), g]);
  }

  /** Peças feitas por `fn`, giradas em torno do eixo vertical: as casas nascem viradas para X. */
  girado(angulo: number, fn: (o: Obra) => void): void {
    const parte = new Obra();
    fn(parte);
    const m = new THREE.Matrix4().makeRotationY(angulo);
    for (const [chave, lista] of parte.pecas) this.pecas.set(chave, [...(this.pecas.get(chave) ?? []), ...lista.map((g) => g.applyMatrix4(m))]);
  }

  bloco(superficie: Superficie, lugar: Trio, tamanho: Trio, extra: Extra = {}): void {
    this.forma(superficie, new THREE.BoxGeometry(...tamanho), lugar, extra);
  }
}

export const ANDAR = 2.7;

export interface Casa {
  readonly lado: 1 | -1;
  readonly frente: number;
  readonly fundo: number;
  readonly de: number;
  readonly ate: number;
  readonly andares: number;
  readonly parede: Superficie;
  readonly cor: string;
  /** Altura do terreno onde a casa pisa. */
  readonly base: number;
}

/** Uma abertura na fachada: vão escuro, moldura, peitoril e grade, ou folha de porta de ferro. */
function abertura(o: Obra, c: Casa, z: number, y: number, porta: boolean, acaso: () => number): void {
  const s = -c.lado;
  const x = c.frente;
  const [l, a] = porta ? [0.86, 2.06] : [1.0, 0.95];
  const d = { detalhe: true };
  o.bloco('plastico', [x + s * 0.005, y, z], [0.03, a, l], { ...d, cor: '#0b0d10' });
  for (const lado of [-1, 1]) o.bloco('concreto', [x + s * 0.035, y, z + lado * (l / 2 + 0.045)], [0.09, a + 0.18, 0.09], d);
  o.bloco('concreto', [x + s * 0.035, y + a / 2 + 0.045, z], [0.09, 0.09, l], d);
  if (porta) {
    const cor = ['#5c7a66', '#7a5a46', '#5a6f86', '#8a8a86'][Math.floor(acaso() * 4)];
    o.bloco('porta', [x + s * 0.03, y, z], [0.045, a - 0.03, l - 0.03], { ...d, cor });
    for (const f of [-0.6, 0.1, 0.72]) o.bloco('porta', [x + s * 0.058, y + f, z], [0.02, 0.05, l - 0.12], { ...d, cor });
    o.forma('telha', new THREE.SphereGeometry(0.028, 10, 8), [x + s * 0.085, y - 0.02, z + l * 0.38], d);
    return;
  }
  o.bloco('concreto', [x + s * 0.09, y - a / 2 - 0.04, z], [0.2, 0.07, l + 0.26], d);
  if (acaso() < 0.6) {
    for (let i = 0; i < 7; i++) o.forma('porta', new THREE.CylinderGeometry(0.009, 0.009, a, 6), [x + s * 0.075, y, z - l / 2 + (l / 6) * i], { ...d, cor: '#3b3f42' });
    for (const f of [-0.3, 0.3]) o.bloco('porta', [x + s * 0.075, y + f, z], [0.014, 0.025, l], { ...d, cor: '#3b3f42' });
  } else {
    o.bloco('plastico', [x + s * 0.03, y, z + l * 0.24], [0.035, a - 0.04, l * 0.48], { ...d, cor: '#4c5358' });
  }
}

function telhado(o: Obra, c: Casa, y: number, acaso: () => number): void {
  const x = (c.frente + c.fundo) / 2;
  const z = (c.de + c.ate) / 2;
  const [l, p] = [Math.abs(c.fundo - c.frente), c.de - c.ate];
  const d = { detalhe: true };
  const bx = c.frente + c.lado * 1;
  if (acaso() < 0.75) {
    const zz = z + (acaso() - 0.5) * p * 0.4;
    o.bloco('concreto', [bx, y + 0.3, zz], [1.1, 0.6, 1.1]);
    o.forma('plastico', new THREE.CylinderGeometry(0.58, 0.46, 0.84, 24), [bx, y + 1.02, zz], { ...d, cor: '#1c6a96' });
    o.forma('plastico', new THREE.CylinderGeometry(0.2, 0.62, 0.13, 24), [bx, y + 1.5, zz], { ...d, cor: '#2676a4' });
  }
  if (acaso() < 0.55) {
    o.bloco('telha', [x + c.lado * 0.3, y + 1.9, z], [l - 0.3, 0.04, p * 0.8], { giro: [0, 0, c.lado * 0.09] });
    for (const lado of [-1, 1]) o.bloco('concreto', [c.frente + c.lado * 0.7, y + 0.95, z + lado * p * 0.34], [0.14, 1.9, 0.14], d);
  } else {
    o.bloco('tijolo', [c.frente + c.lado * 0.08, y + 0.36, z], [0.14, 0.72, p - 0.1]);
    // Ferros de espera: a casa ainda vai crescer.
    for (const lado of [-1, 1])
      for (const [i, j] of [[0, 0], [0.11, 0], [0, 0.11], [0.11, 0.11]] as const)
        o.forma('telha', new THREE.CylinderGeometry(0.007, 0.007, 0.9, 5), [c.frente + c.lado * (0.1 + i), y + 1.1, z + lado * (p / 2 - 0.25) + j], { ...d, cor: '#7c4a30', giro: [0.05 * lado, 0, 0.04] });
  }
}

export function casa(o: Obra, c: Casa, acaso: () => number): void {
  const pes = c.base;
  const piso = c.base;
  const topo = piso + c.andares * ANDAR;
  const x = (c.frente + c.fundo) / 2;
  const z = (c.de + c.ate) / 2;
  const [l, p] = [Math.abs(c.fundo - c.frente), c.de - c.ate];
  o.bloco(c.parede, [x, (pes - 1 + topo) / 2, z], [l, topo - pes + 1, p], { cor: c.cor });
  const d = { detalhe: true };
  const s = -c.lado;
  for (let n = 1; n <= c.andares; n++) o.bloco('concreto', [x + s * 0.09, piso + n * ANDAR, z], [l + 0.18, 0.17, p + 0.02]);
  if (c.parede === 'tijolo') for (const zz of [c.de - 0.12, c.ate + 0.12]) o.bloco('concreto', [c.frente + s * 0.012, (pes + topo) / 2, zz], [0.05, topo - pes, 0.24], d);
  const vaos = Math.max(1, Math.floor(p / 2.3));
  const portaEm = Math.floor(acaso() * vaos);
  for (let n = 0; n < c.andares; n++)
    for (let v = 0; v < vaos; v++) {
      const zz = c.de - (p / vaos) * (v + 0.5);
      const naPorta = n === 0 && v === portaEm;
      if (naPorta) abertura(o, c, zz, c.base + 1.04, true, acaso);
      else if (piso + n * ANDAR > c.base - 0.3 && acaso() < 0.8) abertura(o, c, zz, piso + n * ANDAR + 1.5, false, acaso);
    }
  const cano = c.ate + 0.5;
  o.forma('plastico', new THREE.CylinderGeometry(0.05, 0.05, topo - c.base, 12), [c.frente + s * 0.07, (topo + c.base) / 2, cano], { ...d, cor: '#c9c4b6' });
  if (acaso() < 0.5) {
    const y = piso + ANDAR * (c.andares - 1) + 2.1;
    o.bloco('plastico', [c.frente + s * 0.17, y, z + p * 0.2], [0.32, 0.5, 0.74], { ...d, cor: '#c8c6bd' });
    o.forma('plastico', new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24), [c.frente + s * 0.335, y, z + p * 0.2 - 0.1], { ...d, cor: '#2c2e2e', giro: [0, 0, Math.PI / 2] });
  }
  telhado(o, c, topo, acaso);
}

export function fio(o: Obra, a: Trio, b: Trio, barriga: number): void {
  const meio: Trio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - barriga, (a[2] + b[2]) / 2];
  const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...meio), new THREE.Vector3(...b));
  o.forma('plastico', new THREE.TubeGeometry(curva, 16, 0.011, 4), [0, 0, 0], { detalhe: true, cor: '#16171a' });
}


const semCor = new THREE.MeshBasicMaterial({ colorWrite: false });

export function erguer(o: Obra, paleta: Paleta, profundidadeAntes: boolean): THREE.Group {
  const grupo = new THREE.Group();
  for (const [chave, geometrias] of o.pecas) {
    const [superficie, detalhe] = chave.split('/') as [Superficie, string];
    const geometria = mergeGeometries(geometrias);
    for (const g of geometrias) g.dispose();
    const malha = new THREE.Mesh(geometria, paleta[superficie]);
    malha.receiveShadow = true; malha.castShadow = detalhe !== '1';
    malha.matrixAutoUpdate = false;
    // Marca antes a distância das paredes, para a placa não pintar o que fica escondido.
    if (profundidadeAntes && detalhe !== '1') { const p = new THREE.Mesh(geometria, semCor); p.renderOrder = -5; malha.add(p); }
    grupo.add(malha);
  }
  return grupo;
}
