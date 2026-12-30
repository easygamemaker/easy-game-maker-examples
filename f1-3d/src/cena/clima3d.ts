/** O tempo na imagem: luz, neblina, gotas no ar e os valores que o asfalto, o céu e a lente leem. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { limitar, suave } from '../regras/comum.ts';

/** Lidos direto pelos materiais: água na pista, chuva no ar, nuvens e o relógio, de 0 a 1. */
export const CLIMA = { uAgua: { value: 0 }, uChuva: { value: 0 }, uNuvem: { value: 0 }, uHora: { value: 0 } };
const CAIXA = [26, 13, 30] as const;
export interface Ceu { readonly sun: THREE.DirectionalLight }

export class Clima3D {
  private readonly gotas: THREE.LineSegments; private readonly u; private sol = 1; private ambiente = 1; private readonly nevoa = new THREE.Color(); private readonly cinza = new THREE.Color(); private longe = 2400; private perto = 260; private readonly antes = new THREE.Vector3(); private readonly v = new THREE.Vector3();
  constructor(private readonly cena: THREE.Scene, private readonly ceu: Ceu, quantas: number) {
    const p = new Float32Array(quantas * 6), k = new Float32Array(quantas * 4);
    for (let i = 0; i < quantas; i++) { const x = Math.random(), y = Math.random(), z = Math.random(), s = Math.random(); p.set([x, y, z, x, y, z], i * 6); k.set([0, s, 1, s], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('dado', new THREE.BufferAttribute(k, 2));
    this.u = { caixa: { value: new THREE.Vector3(...CAIXA) }, centro: { value: new THREE.Vector3() }, risco: { value: new THREE.Vector3() }, cor: { value: new THREE.Color('#c9d2dc') }, ...CLIMA };
    this.gotas = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec2 dado; uniform vec3 caixa, centro, risco; uniform float uHora, uChuva; varying float a;
        void main() { vec3 c = position * caixa; c.y -= uHora * (9.0 + 3.0 * dado.y); c.x += uHora * 1.2; vec3 q = mod(c - centro, caixa) - caixa * 0.5 + centro; q += risco * dado.x * (0.7 + 0.6 * dado.y);
          a = step(dado.y, uChuva) * (0.62 - 0.44 * dado.x); vec4 v = viewMatrix * vec4(q, 1.0); a *= smoothstep(0.6, 2.4, -v.z) * (1.0 - smoothstep(12.0, 18.0, -v.z)); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 cor; varying float a; void main() { if (a < 0.004) discard; gl_FragColor = vec4(cor * 0.8, a); }' }));
    this.gotas.frustumCulled = false; this.gotas.renderOrder = 6; this.gotas.visible = false; cena.add(this.gotas);
  }
  /** Guarda a luz de tempo bom deste circuito. */
  base(noite: boolean): void { const f = this.cena.fog as THREE.Fog; this.sol = this.ceu.sun.intensity; this.ambiente = this.cena.environmentIntensity; this.nevoa.copy(f.color); this.perto = f.near; this.longe = f.far; this.cinza.set(noite ? '#1b1e26' : '#98a1a9'); this.u.cor.value.set(noite ? '#8f9bb0' : '#c9d2dc'); }
  passar(dt: number, c: { nuvem: number; chuva: number; agua: number }, olho: THREE.Vector3, coberto: boolean): void {
    const n = suave(0.35, 1, c.nuvem), f = this.cena.fog as THREE.Fog; CLIMA.uAgua.value = c.agua; CLIMA.uChuva.value = c.chuva; CLIMA.uNuvem.value = n; CLIMA.uHora.value = (CLIMA.uHora.value + dt) % 600;
    this.ceu.sun.intensity = this.sol * (1 - 0.9 * n); this.ceu.sun.shadow.intensity = 1 - 0.65 * n; this.cena.environmentIntensity = this.ambiente * (1 + 0.2 * n - 0.2 * c.chuva);
    f.color.copy(this.nevoa).lerp(this.cinza, n); f.near = this.perto * (1 - 0.85 * c.chuva); f.far = this.longe * (1 - 0.3 * n) * (1 - 0.6 * c.chuva);
    // O risco da gota é a queda dela menos o movimento da câmera.
    this.v.copy(olho).sub(this.antes); if (this.v.length() > 6) this.v.set(0, 0, 0); this.antes.copy(olho); const k = 1 / Math.max(dt, 1 / 240), e = 0.022;
    this.u.risco.value.set(1.2 * e - limitar(this.v.x * k, -60, 60) * e * 0.6, -11 * e - this.v.y * k * e, -limitar(this.v.z * k, -60, 60) * e * 0.6);
    this.u.centro.value.copy(olho); this.gotas.visible = c.chuva > 0.02 && !coberto;
  }
}
