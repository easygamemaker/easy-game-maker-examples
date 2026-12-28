import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEGRAU, TRECHOS, chao, sorteio, type Caixa } from './logica';
import type { Paleta, Superficie } from './materiais';

/**
 * O morro: casas empilhadas, escadarias, lajes, fios e caixas-d'água, tudo por conta. As peças de
 * cada superfície viram uma malha só, então o bairro inteiro custa umas quinze chamadas de desenho.
 */

type Trio = readonly [number, number, number];
interface Extra {
  readonly cor?: string;
  readonly giro?: Trio;
  /** Detalhe: só aparece da fase 1 em diante. */
  readonly detalhe?: boolean;
}

export interface Morro {
  readonly grupo: THREE.Group;
  readonly caixas: readonly Caixa[];
  vestir(paleta: Paleta, comDetalhe: boolean): void;
}

const PINTURAS = ['#b7c4b4', '#c9a57c', '#8fb0b8', '#c98f7c', '#cfc7b2', '#a9b88f', '#b8a6bb', '#d0b46a'] as const;

class Obra {
  readonly pecas = new Map<string, THREE.BufferGeometry[]>();
  readonly caixas: Caixa[] = [];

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

  bloco(superficie: Superficie, lugar: Trio, tamanho: Trio, extra: Extra = {}): void {
    this.forma(superficie, new THREE.BoxGeometry(...tamanho), lugar, extra);
  }

  solido(superficie: Superficie, lugar: Trio, tamanho: Trio, extra: Extra = {}): void {
    this.bloco(superficie, lugar, tamanho, extra);
    const [x, y, z] = lugar;
    const [l, a, p] = tamanho;
    this.caixas.push({ min: { x: x - l / 2, y: y - a / 2, z: z - p / 2 }, max: { x: x + l / 2, y: y + a / 2, z: z + p / 2 } });
  }
}

const ANDAR = 2.7;

interface Casa {
  readonly lado: 1 | -1;
  readonly frente: number;
  readonly fundo: number;
  readonly de: number;
  readonly ate: number;
  readonly andares: number;
  readonly parede: Superficie;
  readonly cor: string;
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

function casa(o: Obra, c: Casa, acaso: () => number): void {
  const pes = Math.min(chao(c.de), chao(c.ate));
  const piso = Math.max(chao(c.de), chao(c.ate));
  const topo = piso + c.andares * ANDAR;
  const x = (c.frente + c.fundo) / 2;
  const z = (c.de + c.ate) / 2;
  const [l, p] = [Math.abs(c.fundo - c.frente), c.de - c.ate];
  o.solido(c.parede, [x, (pes - 1 + topo) / 2, z], [l, topo - pes + 1, p], { cor: c.cor });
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
      if (naPorta) abertura(o, c, zz, chao(zz) + 1.04, true, acaso);
      else if (piso + n * ANDAR > chao(zz) - 0.3 && acaso() < 0.8) abertura(o, c, zz, piso + n * ANDAR + 1.5, false, acaso);
    }
  const cano = c.ate + 0.5;
  o.forma('plastico', new THREE.CylinderGeometry(0.05, 0.05, topo - chao(cano), 12), [c.frente + s * 0.07, (topo + chao(cano)) / 2, cano], { ...d, cor: '#c9c4b6' });
  if (acaso() < 0.5) {
    const y = piso + ANDAR * (c.andares - 1) + 2.1;
    o.bloco('plastico', [c.frente + s * 0.17, y, z + p * 0.2], [0.32, 0.5, 0.74], { ...d, cor: '#c8c6bd' });
    o.forma('plastico', new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24), [c.frente + s * 0.335, y, z + p * 0.2 - 0.1], { ...d, cor: '#2c2e2e', giro: [0, 0, Math.PI / 2] });
  }
  telhado(o, c, topo, acaso);
}

function chaoDoMorro(o: Obra): void {
  for (const t of TRECHOS) {
    const comprimento = t.de - t.ate;
    if (t.y0 === t.y1) {
      o.bloco('chao', [0, t.y0 - 0.5, (t.de + t.ate) / 2], [19, 1, comprimento]);
      continue;
    }
    const n = Math.round(comprimento / DEGRAU.profundidade);
    for (let i = 0; i < n; i++) {
      const y = t.y0 + (i + 1) * DEGRAU.altura;
      const z = t.de - (i + 0.5) * DEGRAU.profundidade;
      o.bloco('chao', [0, y - 0.5, z], [4.4, 1, DEGRAU.profundidade]);
      o.bloco('concreto', [0, y - 0.022, z + DEGRAU.profundidade / 2 - 0.02], [4.3, 0.05, 0.07], { detalhe: true });
    }
    // Corrimão de cano, com os montantes acompanhando a subida.
    const inclina = Math.atan2(t.y1 - t.y0, comprimento);
    const d = { detalhe: true, cor: '#8d9a94' };
    o.forma('porta', new THREE.CylinderGeometry(0.024, 0.024, Math.hypot(comprimento, t.y1 - t.y0), 10), [1.78, (t.y0 + t.y1) / 2 + 0.95, (t.de + t.ate) / 2], { ...d, giro: [-Math.PI / 2 + inclina, 0, 0] });
    for (let i = 0; i <= 4; i++) o.forma('porta', new THREE.CylinderGeometry(0.02, 0.02, 0.95, 8), [1.78, chao(t.de - (comprimento * i) / 4) + 0.47, t.de - (comprimento * i) / 4], d);
  }
}

function fio(o: Obra, a: Trio, b: Trio, barriga: number): void {
  const meio: Trio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - barriga, (a[2] + b[2]) / 2];
  const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...meio), new THREE.Vector3(...b));
  o.forma('plastico', new THREE.TubeGeometry(curva, 16, 0.011, 4), [0, 0, 0], { detalhe: true, cor: '#16171a' });
}

function postesEFios(o: Obra, acaso: () => number): void {
  const postes: Trio[] = [[1.75, 0, 2.5], [-1.72, 0, -5.4], [4.5, 0, -14.6], [-1.72, 0, -27.4], [4.4, 0, -36], [-4.4, 0, -52]].map(([x = 0, , z = 0]) => [x, chao(z) + 6.4, z]);
  for (const [x, y, z] of postes) {
    o.forma('concreto', new THREE.CylinderGeometry(0.09, 0.14, 7.4, 12), [x, y - 3.7, z]);
    o.bloco('concreto', [x, y - 0.35, z], [1.3, 0.1, 0.1], { detalhe: true });
    o.forma('plastico', new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10), [x + 0.4, y - 0.22, z], { detalhe: true, cor: '#5a3a2c' });
  }
  postes.slice(1).forEach((p, i) => {
    const antes = postes[i];
    if (!antes) return;
    for (let k = 0; k < 7; k++) {
      const desvio = -0.6 + k * 0.2;
      fio(o, [antes[0] + desvio, antes[1] - 0.28 - acaso() * 0.7, antes[2]], [p[0] + desvio, p[1] - 0.28 - acaso() * 0.7, p[2]], 0.4 + acaso() * 0.9);
    }
  });
  for (const z of [1, -4, -9, -31]) fio(o, [-2.1, chao(z) + 4.6 + acaso(), z], [2.1, chao(z) + 4.2 + acaso(), z - 2 + acaso() * 4], 0.5);
}

function tambor(o: Obra, x: number, z: number, cor: string): void {
  const y = chao(z);
  o.forma('porta', new THREE.CylinderGeometry(0.29, 0.29, 0.88, 28), [x, y + 0.44, z], { cor });
  for (const f of [0.03, 0.3, 0.58, 0.86]) o.forma('porta', new THREE.TorusGeometry(0.293, 0.013, 6, 28), [x, y + f, z], { detalhe: true, cor, giro: [Math.PI / 2, 0, 0] });
  o.caixas.push({ min: { x: x - 0.27, y, z: z - 0.27 }, max: { x: x + 0.27, y: y + 0.88, z: z + 0.27 } });
}

/** Muretas, pilhas de tijolo e tambores: tudo que protege quem atira, dos dois lados. */
function abrigos(o: Obra, acaso: () => number): void {
  const mureta = (x: number, z: number, l: number, p: number, a = 1.02): void => {
    o.solido('tijolo', [x, chao(z) + a / 2, z], [l, a, p]);
    o.bloco('concreto', [x, chao(z) + a + 0.03, z], [l + 0.07, 0.07, p + 0.07]);
  };
  mureta(-1.35, 3.4, 1.2, 0.18);
  mureta(1.3, -3.6, 1.2, 0.18);
  mureta(-2.9, -17, 2, 0.2);
  mureta(2.6, -19.6, 1.8, 0.2);
  mureta(-2.8, -23.4, 1.9, 0.2);
  mureta(3, -24, 1.6, 0.2);
  mureta(2.8, -40, 1.9, 0.2);
  mureta(-2.6, -37.8, 1.9, 0.2);
  mureta(-1.7, -42.8, 1.6, 0.2);
  for (const [x, z, cor] of [[1.6, -14.7, '#7f9db5'], [1.95, -15.3, '#b06a48'], [-4.3, -21.8, '#7f9db5'], [4.2, -29 + 3.2, '#8aa06e'], [-4.1, -44.4, '#b06a48'], [-1.55, 1.2, '#7f9db5']] as const) tambor(o, x, z, cor);
  const pilha = (x: number, z: number): void => {
    const y = chao(z);
    o.caixas.push({ min: { x: x - 0.5, y, z: z - 0.35 }, max: { x: x + 0.5, y: y + 0.95, z: z + 0.35 } });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
      if (i === 4 && acaso() < 0.4) continue;
      o.bloco('concreto', [x - 0.33 + j * 0.33 + acaso() * 0.02, y + 0.095 + i * 0.19, z - 0.21 + k * 0.21], [0.31, 0.18, 0.19], { cor: '#d88a68', giro: [0, (acaso() - 0.5) * 0.07, 0] });
    }
  };
  pilha(1.55, -21.9);
  pilha(1.2, -37.4);
}

function varais(o: Obra, acaso: () => number): void {
  const cores = ['#c9d2d6', '#a8433a', '#3f6d92', '#d8c48a', '#70886a'];
  for (const z of [-3, -29.4, -17.4]) {
    const largo = z === -17.4 ? 4.8 : 2;
    const y = chao(z) + 4.3;
    fio(o, [-largo, y, z], [largo, y, z], 0.2);
    for (let i = 0; i < 5; i++) {
      const pano = new THREE.PlaneGeometry(0.62, 0.8, 8, 8);
      const p = pano.getAttribute('position');
      for (let v = 0; v < p.count; v++) p.setZ(v, Math.sin(p.getX(v) * 11 + i) * 0.03 * (0.5 - p.getY(v)));
      pano.computeVertexNormals();
      const x = -largo * 0.6 + i * largo * 0.3;
      const cor = cores[Math.floor(acaso() * cores.length)];
      o.forma('plastico', pano.clone(), [x, y - 0.55, z], { detalhe: true, cor });
      o.forma('plastico', pano.rotateY(Math.PI), [x, y - 0.55, z - 0.004], { detalhe: true, cor });
    }
  }
}

/** As casas de trás, sem capricho: só silhueta, janela e laje, subindo com a encosta. */
function fundos(o: Obra, acaso: () => number): void {
  for (let i = 0; i < 64; i++) {
    const lado = i % 2 ? 1 : -1;
    const z = 8 - acaso() * 66;
    const x = lado * (12 + acaso() * 15);
    const base = chao(z) - 1 + (Math.abs(x) - 11) * 0.28;
    const [l, a, p] = [3.5 + acaso() * 2.5, 3 + Math.floor(acaso() * 3) * 2.6, 3.5 + acaso() * 2.5];
    const parede: Superficie = acaso() < 0.62 ? 'tijolo' : 'reboco';
    o.bloco(parede, [x, base + a / 2, z], [l, a + 3, p], { cor: PINTURAS[Math.floor(acaso() * PINTURAS.length)] });
    o.bloco('concreto', [x, base + a + 1.5, z], [l + 0.3, 0.16, p + 0.3]);
    for (let n = 0; n < 3; n++) o.bloco('plastico', [x - (lado * l) / 2, base + a - 0.2, z - 1.2 + n * 1.2], [0.06, 0.9, 0.7], { detalhe: true, cor: '#14181d' });
    if (acaso() < 0.5) o.forma('plastico', new THREE.CylinderGeometry(0.6, 0.5, 0.9, 16), [x, base + a + 2.05, z], { detalhe: true, cor: '#1c6a96' });
  }
}

const RUA: readonly (readonly [lado: 1 | -1, frente: number, de: number, ate: number, andares: number, parede: Superficie])[] = [
  [-1, 2.05, 12, 5.6, 2, 'reboco'], [1, 2.05, 12, 4.4, 2, 'tijolo'],
  [-1, 2.15, 5.6, -0.4, 2, 'tijolo'], [1, 2.0, 4.4, -2.4, 3, 'reboco'],
  [-1, 2.0, -0.4, -6.6, 2, 'reboco'], [1, 2.1, -2.4, -8, 1, 'tijolo'],
  [-1, 2.1, -6.6, -13.2, 1, 'tijolo'], [1, 2.0, -8, -13.2, 2, 'reboco'],
  [-1, 5, -13.2, -19, 1, 'reboco'], [1, 5, -13.2, -19, 2, 'tijolo'],
  [-1, 5, -21, -27, 2, 'tijolo'], [1, 5, -21, -27, 1, 'reboco'],
  [-1, 2.05, -27, -34.2, 1, 'reboco'], [1, 2.05, -27, -34.2, 1, 'tijolo'],
  [-1, 5, -34.2, -46, 1, 'tijolo'], [1, 5, -34.2, -40, 2, 'reboco'], [1, 5, -40, -46, 1, 'tijolo'],
  [-1, 5, -48, -56, 1, 'reboco'], [1, 5, -48, -56, 1, 'reboco'],
];

const semCor = new THREE.MeshBasicMaterial({ colorWrite: false });
/** Marca antes a distância de cada parede, para a placa não pintar as que ficam escondidas atrás de outra. */
function soProfundidade(geometria: THREE.BufferGeometry): THREE.Mesh {
  const malha = new THREE.Mesh(geometria, semCor);
  malha.renderOrder = -5;
  return malha;
}

export function construirMorro(profundidadeAntes = false): Morro {
  const acaso = sorteio(2026);
  const o = new Obra();
  chaoDoMorro(o);
  RUA.forEach(([lado, frente, de, ate, andares, parede], i) =>
    casa(o, { lado, frente: lado * frente, fundo: lado * 9.5, de, ate, andares, parede, cor: parede === 'reboco' ? (PINTURAS[i % PINTURAS.length] ?? '#ffffff') : '#ffffff' }, acaso),
  );
  // Fecho dos becos, do pé da viela e do mirante no alto.
  for (const lado of [-1, 1]) for (const z of [-20, -47]) o.solido('reboco', [lado * 9.2, chao(z) + 1.5, z], [0.3, 3, 2.2], { cor: '#b7c4b4' });
  o.solido('tijolo', [0, 1.6, 11], [4.4, 3.2, 0.3]);
  o.solido('concreto', [0, chao(-56) + 0.45, -56], [10.4, 0.9, 0.24]);
  postesEFios(o, acaso);
  abrigos(o, acaso);
  varais(o, acaso);
  fundos(o, acaso);

  const grupo = new THREE.Group();
  const malhas = [...o.pecas].map(([chave, geometrias]) => {
    const [superficie, detalhe] = chave.split('/') as [Superficie, string];
    const geometria = mergeGeometries(geometrias);
    for (const g of geometrias) g.dispose();
    const malha = new THREE.Mesh(geometria);
    malha.castShadow = malha.receiveShadow = true;
    if (profundidadeAntes) malha.add(soProfundidade(geometria));
    grupo.add(malha);
    return { malha, superficie, detalhe: detalhe === '1' };
  });
  return {
    grupo,
    caixas: o.caixas,
    vestir(paleta, comDetalhe): void {
      for (const m of malhas) {
        m.malha.material = paleta[m.superficie];
        m.malha.visible = comDetalhe || !m.detalhe;
      }
    },
  };
}
