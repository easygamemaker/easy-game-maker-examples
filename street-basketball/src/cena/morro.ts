/** Quadra do morro: fim de tarde, casas em degraus, mural, gente na grade e a cidade ao longe. */
import * as THREE from 'three';
import { Obra, PINTURAS, casa, erguer, fio, type Trio } from './obra.ts';
import { criar, criarPaletas } from './materiais.ts';
import { criarPiso, pintura } from './quadra.ts';
import { horizonte, muroPintado, type Cenario, type Opcoes } from './arena.ts';
import { Plateia, type Lugar } from './plateia.ts';
import { sorteio } from '../jogo/quadra.ts';

function ruas(o: Obra): void {
  const acaso = sorteio(77);
  o.bloco('chao', [0, -0.5, 0], [80, 1, 60]);
  // Mureta e arquibancada de concreto atrás da grade do fundo.
  for (let i = 0; i < 3; i++) o.bloco('concreto', [0, 0.22 + i * 0.42, -10.1 - i * 0.85], [23, 0.44 + i * 0.84 - i * 0.42, 0.86]);
  o.bloco('concreto', [0, 0.3, 9.9], [30, 0.6, 0.24]);
  // Três fileiras de casas subindo a encosta do fundo, viradas para a quadra.
  o.girado(-Math.PI / 2, (p) => {
    for (let f = 0; f < 4; f++) {
      let z = 33 + acaso() * 3;
      while (z > -33) {
        const larga = 4.4 + acaso() * 3, tijolo = acaso() < 0.52, base = f * 3.1;
        casa(p, { lado: -1, frente: -(14.6 + f * 6.2 + acaso() * 0.8), fundo: -(20 + f * 6.2), de: z, ate: z - larga, andares: 1 + Math.floor(acaso() * 2.6), parede: tijolo ? 'tijolo' : 'reboco', cor: tijolo ? '#ffffff' : PINTURAS[Math.floor(acaso() * PINTURAS.length)]!, base }, acaso);
        z -= larga + (acaso() < 0.25 ? 1.1 : 0.05);
      }
    }
  });
  // Pontas da quadra: casas mais perto, que fecham a vista de quem ataca.
  for (const lado of [-1, 1] as const) for (let f = 0; f < 3; f++) {
    let z = 24;
    while (z > -13) {
      const larga = 4.2 + acaso() * 2.6, tijolo = acaso() < 0.5;
      casa(o, { lado, frente: lado * (16.5 + f * 6 + acaso() * 0.8), fundo: lado * (22 + f * 6), de: z, ate: z - larga, andares: 1 + Math.floor(acaso() * 2.4), parede: tijolo ? 'tijolo' : 'reboco', cor: tijolo ? '#ffffff' : PINTURAS[Math.floor(acaso() * PINTURAS.length)]!, base: f * 2.7 }, acaso);
      z -= larga + 0.1;
    }
  }
  // Terreno em degraus sob as fileiras de trás.
  for (let f = 1; f < 4; f++) { o.bloco('concreto', [0, f * 1.55 - 0.1, -(14.3 + f * 6.2) - 6], [80, f * 3.1, 12]); }
  for (const l of [-1, 1]) for (let f = 1; f < 3; f++) o.bloco('concreto', [l * (16.2 + f * 6 + 5), f * 1.35 - 0.1, 5], [10, f * 2.7, 38]);
  const postes: Trio[] = [[-13.9, 7.6, -9.6], [0, 7.6, -13.6], [13.9, 7.6, -9.6], [15.4, 7.6, 11.5], [-15.4, 7.6, 11.5]];
  for (const [x, y, z] of postes) { o.forma('concreto', new THREE.CylinderGeometry(0.1, 0.15, y, 12), [x, y / 2, z]); o.bloco('concreto', [x, y - 0.4, z], [1.4, 0.1, 0.1], { detalhe: true }); }
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 4]] as const) for (let k = 0; k < 5; k++) { const p = postes[a]!, q = postes[b]!, d = -0.6 + k * 0.3; fio(o, [p[0] + d, p[1] - 0.35 - acaso() * 0.4, p[2]], [q[0] + d, q[1] - 0.35 - acaso() * 0.4, q[2]], 0.6 + acaso() * 0.7); }
}

function lugares(): Lugar[] {
  const acaso = sorteio(11), r: Lugar[] = [];
  for (let i = 0; i < 3; i++) for (let x = -11; x <= 11; x += 0.95 + acaso() * 1.1) if (acaso() < 0.8 - i * 0.1) r.push({ x, y: 0.44 + i * 0.42, z: -10.1 - i * 0.85 });
  for (const l of [-1, 1]) for (let z = -6; z <= 6; z += 1 + acaso() * 1.4) if (acaso() < 0.75) r.push({ x: l * (14.2 + acaso() * 0.7), y: 0, z });
  return r;
}

export function criarMorro({ nitidez, leve, modesta }: Opcoes): Cenario {
  const grupo = new THREE.Group(), acabamento = leve ? 'liso' : 'foto', paleta = criarPaletas(nitidez, { leve, modesta })[acabamento];
  const o = new Obra(); ruas(o);
  grupo.add(erguer(o, paleta, modesta));
  grupo.add(criarPiso(criar('piso', acabamento, nitidez, modesta, pintura({ dentro: '#1f6f78', garrafao: '#c25234', fora: '#7d8f86', linha: '#f1e9d6' }, leve ? 0.35 : modesta ? 0.75 : 1))));
  // Mural pintado no paredão atrás da arquibancada.
  grupo.add(muroPintado('mural', 17, 3.4, 24, 3.6, -13.1, paleta.concreto, nitidez));
  for (const giro of [Math.PI, 0]) grupo.add(horizonte('horizonte-morro', { giro, largo: 2.6, alto: 150, y: 30, claro: 1.15, some: [0.92, 0.66] }));
  const gente = new Plateia(lugares()); grupo.add(gente.malha);
  return {
    grupo, gente, look: { bloom: 0.22, grade: 0.5, vignette: 0.32, grain: 0.12 }, grade: '#3d6c6c',
    ceu: { preset: 'golden', intensity: 5.2, elevation: 32, azimuth: 52, ambient: 1.55, colors: { zenith: '#5b90c4', horizon: '#f0d5ae', ground: '#8a7a68', sun: '#ffcf96' } },
  };
}
