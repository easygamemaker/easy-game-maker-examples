/** O que ajuda a bater a falta e o pênalti: o começo do caminho da bola, o alvo no gol e o anel do tempo certo. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { BOLA, type Bola } from '../jogo/bola.ts';
import { CAMPO } from '../jogo/campo.ts';
import { ajuste, batidaIdeal, caminho, NA_HORA } from '../jogo/mira.ts';
import type { Parada, Partida } from '../jogo/tipos.ts';

const PONTOS = 30, LARGURA = 0.032, ANEL = { perto: 0.24, cresce: 1.15 };
const tinta = (cor: string, opacity: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
export class MiraVista {
  readonly grupo = new THREE.Group();
  private readonly pts = new Float32Array(PONTOS * 3); private readonly fita: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private readonly alvo = new THREE.Group(); private readonly anel: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private readonly base: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  constructor() {
    const g = new THREE.BufferGeometry(), cor = new Float32Array(PONTOS * 8), i: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PONTOS * 6), 3));
    // A fita some aos poucos: mostra a saída da bola, não o fim do lance.
    for (let k = 0; k < PONTOS; k++) for (const e of [0, 1]) cor.set([1, 1, 1, 1 - k / (PONTOS - 1)], (k * 2 + e) * 4); for (let k = 0; k < PONTOS - 1; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    g.setAttribute('color', new THREE.BufferAttribute(cor, 4)); g.setIndex(i); const m = tinta('#5fe3ff', 0.95); m.vertexColors = true; this.fita = new THREE.Mesh(g, m);
    const claro = tinta('#ffffff', 0.9); claro.depthTest = false; this.alvo.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), claro), new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), claro)); this.alvo.rotation.y = Math.PI / 2;
    const roda = (r: number, R: number): THREE.BufferGeometry => new THREE.RingGeometry(r, R, 48).rotateX(-Math.PI / 2); this.base = new THREE.Mesh(roda(ANEL.perto - 0.02, ANEL.perto + 0.02), tinta('#ffffff', 0.8)); this.anel = new THREE.Mesh(roda(0.93, 1), tinta('#ffd23f', 0.95)); this.base.position.y = this.anel.position.y = 0.025;
    this.grupo.add(this.fita, this.alvo, this.base, this.anel); for (const o of [this.fita, this.base, this.anel, ...this.alvo.children]) { o.frustumCulled = false; o.renderOrder = 5; } this.grupo.visible = false;
  }
  /** Sem parada, ou sem mira, nada aparece. */
  passar(m: Partida, q: Parada | null, forca: number, tempo: number): void {
    const a = q?.mira; this.grupo.visible = !!a; if (!q || !a) return; const b = m.bola as Bola, penalti = q.tipo === 'penalti', s = m.sentido[q.time];
    caminho(b, batidaIdeal(m, b, q.time, a, forca, penalti), this.pts); const pos = this.fita.geometry.getAttribute('position') as THREE.BufferAttribute, t = this.pts;
    for (let k = 0; k < PONTOS; k++) { const j = Math.min(k, PONTOS - 2) * 3, dx = t[j + 3]! - t[j]!, dz = t[j + 5]! - t[j + 2]!, l = Math.hypot(dx, dz) || 1, w = LARGURA * (1 + k * 0.05), y = Math.max(0.04, t[k * 3 + 1]! - BOLA.r * 0.5); pos.setXYZ(k * 2, t[k * 3]! - (dz / l) * w, y, t[k * 3 + 2]! + (dx / l) * w); pos.setXYZ(k * 2 + 1, t[k * 3]! + (dz / l) * w, y, t[k * 3 + 2]! - (dx / l) * w); }
    pos.needsUpdate = true; this.alvo.position.set(s * (CAMPO.meioX - 0.02), a.efeito === 'rasteira' && !penalti ? 0.25 : a.y, a.z);
    this.base.position.x = this.anel.position.x = b.x; this.base.position.z = this.anel.position.z = b.z;
    // Parado, o anel respira. Na corrida, fecha até a marca: é a hora do segundo toque.
    const falta = q.bate === null ? 0.24 + Math.sin(tempo * 4) * 0.05 : Math.max(0, q.bate - NA_HORA); if (q.toque === null) this.anel.scale.setScalar(ANEL.perto + falta * ANEL.cresce);
    this.anel.material.color.set(q.toque === null ? '#ffd23f' : ajuste(q.toque) < 0.5 ? '#48e07a' : ajuste(q.toque) < 1 ? '#ffd23f' : '#ff5a46');
  }
}
