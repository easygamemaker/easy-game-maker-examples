/** Coqueiros: tronco curvo e folhas que caem com o peso, com a mesma troca de perto e longe das árvores. */
import * as THREE from 'three';
import { sorteio } from '../regras/comum.ts';
import type { Modelo } from './arvores.ts';
import { tex } from './texturas.ts';

const ALTURA = 9, CURVA = 1.1, FOLHAS = 17, GOMOS = 5;
export function palmeira(semente: number): Modelo {
  const a = sorteio(semente), pos: number[] = [], nor: number[] = [], uv: number[] = [], cor: number[] = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  const poe = (q: THREE.Vector3, m: THREE.Vector3, u: number, v: number, c: readonly [number, number, number]): void => { pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); uv.push(u, v); cor.push(...c); };
  const eixo = (t: number): THREE.Vector3 => new THREE.Vector3(CURVA * t ** 1.7, ALTURA * t - 0.6 * (1 - t), 0), N = 8, L = 6;
  for (let i = 0; i < N; i++) for (let j = 0; j < L; j++) {
    const canto = (di: number, dj: number): void => { const t = (i + di) / N, w = ((j + dj) / L) * Math.PI * 2, r = 0.13 + 0.09 * (1 - t) + 0.16 * Math.max(0, 1 - t * 7), c = (i % 2 ? 0.9 : 1.1) * (0.75 + 0.25 * t); n.set(Math.cos(w), 0, Math.sin(w)); poe(p.copy(eixo(t)).addScaledVector(n, r), n, 0.012, 0.012, [0.33 * c, 0.27 * c, 0.2 * c]); };
    for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) canto(di, dj);
  }
  const topo = eixo(1), lateral = new THREE.Vector3(), rumo = new THREE.Vector3(), cima = new THREE.Vector3(), centro = topo.clone().add(new THREE.Vector3(0, -1.2, 0));
  for (let f = 0; f < FOLHAS; f++) {
    const idade = f / (FOLHAS - 1), giro = f * 2.39996 + a() * 0.3, compr = 3.5 + a() * 0.7 - 0.5 * Math.abs(idade - 0.4), larga = 1.05 + a() * 0.2; let sobe = 1.25 - 1.55 * idade + (a() - 0.5) * 0.2; rumo.set(Math.cos(giro), 0, Math.sin(giro)); lateral.set(-rumo.z, 0, rumo.x);
    // O fim de cada gomo aponta mais para baixo que o anterior.
    const linha = [topo.clone()], alto: THREE.Vector3[] = []; for (let g = 0; g < GOMOS; g++) { linha.push(linha[g]!.clone().addScaledVector(rumo, (Math.cos(sobe) * compr) / GOMOS).add(new THREE.Vector3(0, (Math.sin(sobe) * compr) / GOMOS, 0))); alto.push(cima.copy(rumo).multiplyScalar(-Math.sin(sobe)).add(new THREE.Vector3(0, Math.cos(sobe), 0)).clone()); sobe -= 0.32 + 0.12 * a(); } alto.push(alto.at(-1)!);
    const u0 = idade > 0.72 ? 0.5 : 0, seca = 0.75 + 0.35 * (1 - idade);
    for (let g = 0; g < GOMOS; g++) for (const l of [-1, 1]) {
      const canto = (dg: number, dl: number): void => { const t = (g + dg) / GOMOS, q = linha[g + dg]!.clone().addScaledVector(lateral, dl * l * larga).addScaledVector(alto[g + dg]!, -dl * 0.42 * larga), luz = seca * (0.62 + 0.38 * t); n.copy(q).sub(centro).normalize().lerp(alto[g + dg]!, 0.45).normalize(); poe(q, n, u0 + 0.25 + dl * l * 0.22, 0.03 + t * 0.94, [luz, luz, luz]); };
      for (const [dg, dl] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) canto(dg, dl);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, d, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(d, s));
  return { g, mapa: tex('palma'), alto: 12.4, largo: 10.4, copa: 8, fundo: '#39451a' };
}
