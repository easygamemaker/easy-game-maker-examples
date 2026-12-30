/** Câmeras de corrida: atrás, alta e no carro. Atrasa nas curvas e abre a lente com a velocidade. */
import * as THREE from 'three';
import { angulo, limitar } from '../regras/comum.ts';

export const MODOS = ['atras', 'alta', 'carro'] as const;
export type Modo = (typeof MODOS)[number];
const AJUSTE = { atras: { d: 5.4, h: 1.75, olha: 0.95, lente: 58 }, alta: { d: 8.2, h: 3.4, olha: 0.9, lente: 52 }, carro: { d: 0.25, h: 1.02, olha: 0.9, lente: 70 } } as const;
export class Camera {
  modo: Modo = 'atras'; private rumo = 0; private tranco = 0; private tremor = 0; private t = 0; private g = 0; private noBox = -1; private tv: THREE.Vector3 | null = null; private readonly olho = new THREE.Vector3(); private readonly mira = new THREE.Vector3();
  constructor(private readonly c: THREE.PerspectiveCamera) {}
  trocar(): Modo { this.modo = MODOS[(MODOS.indexOf(this.modo) + 1) % MODOS.length]!; return this.modo; }
  cortar(rumo: number): void { this.rumo = rumo; this.g = 0; }
  trocouMarcha(): void { this.tranco = 1; }
  tremer(f: number): void { this.tremor = Math.max(this.tremor, limitar(f, 0, 1)); }
  passar(dt: number, a: { x: number; y: number; z: number; rumo: number; v: number; gFrente: number; irregular: number; atras: boolean }): void {
    const j = AJUSTE[this.modo]; this.t += dt; this.noBox = -1; this.tv = null;
    this.rumo += angulo(a.rumo - this.rumo) * (this.modo === 'carro' ? 1 : 1 - Math.exp(-dt * (5 + a.v * 0.06)));
    this.g += (a.gFrente - this.g) * (1 - Math.exp(-dt * 5)); this.tranco *= Math.exp(-dt * 9); this.tremor *= Math.exp(-dt * 5);
    const r = this.rumo + (a.atras ? Math.PI : 0), s = Math.sin(r), k = Math.cos(r), d = this.modo === 'carro' ? j.d : j.d + limitar(this.g, -4, 2) * 0.16;
    const treme = (a.v / 90) ** 2 * 0.007 + this.tremor * 0.12 + a.irregular * Math.min(1, a.v / 20) * 0.03;
    this.olho.set(a.x - s * d, a.y + j.h + Math.sin(this.t * 71) * treme, a.z - k * d); this.olho.x += Math.sin(this.t * 53) * treme * 0.6;
    this.mira.set(a.x + s * 9, a.y + j.olha + (this.modo === 'carro' ? 0 : -0.15), a.z + k * 9);
    this.c.position.copy(this.olho); this.c.up.set(0, 1, 0); this.c.lookAt(this.mira);
    const alvo = j.lente + limitar(a.v / 90, 0, 1) * 11 + this.tranco * 2;
    if (Math.abs(this.c.fov - alvo) > 0.02) { this.c.fov = alvo; this.c.updateProjectionMatrix(); }
  }
  /** Câmera de televisão na beira da pista: fica parada e acompanha o carro que recebeu a bandeirada. */
  chegada(dt: number, a: { x: number; y: number; z: number }, onde: { x: number; y: number; z: number }): void {
    if (!this.tv) this.tv = new THREE.Vector3(onde.x, onde.y + 1.5, onde.z); this.t += dt; const d = this.tv.distanceTo(this.mira.set(a.x, a.y + 0.5, a.z));
    this.c.fov = limitar(2 * Math.atan(3.6 / Math.max(4, d)) * 57.3, 9, 62); this.c.position.copy(this.tv); this.c.lookAt(this.mira.x, this.mira.y + Math.sin(this.t * 3) * 0.05, this.mira.z); this.c.updateProjectionMatrix();
  }
  /** Durante a parada, dá a volta pelo lado do muro, de trás para a frente do carro. */
  servico(dt: number, a: { x: number; y: number; z: number; rumo: number }, garagem: 1 | -1): void {
    this.noBox = this.noBox < 0 ? 0 : this.noBox + dt; const s = 1 - Math.exp(-this.noBox * 0.42), r = a.rumo - garagem * (2.3 - 1.25 * s), d = 7.4 - 0.9 * s;
    this.c.fov = 50; this.c.position.set(a.x + Math.sin(r) * d, a.y + 2.9 - 0.7 * s, a.z + Math.cos(r) * d); this.c.lookAt(a.x, a.y + 0.55, a.z + 0.4); this.c.updateProjectionMatrix(); this.rumo = a.rumo;
  }
  /** Volta devagar em torno do carro, para a tela de escolha. */
  vitrine(dt: number, a: { x: number; y: number; z: number; rumo: number }, desloca: number): void {
    this.t += dt; const r = a.rumo + 0.62 + Math.sin(this.t * 0.16) * 0.42;
    this.c.fov = 34; this.c.position.set(a.x + Math.sin(r) * 8.4, a.y + 1.55, a.z + Math.cos(r) * 8.4); this.c.lookAt(a.x, a.y + 0.45, a.z);
    this.c.translateX(-desloca); this.c.updateProjectionMatrix();
  }
}
