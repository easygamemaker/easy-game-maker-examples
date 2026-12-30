/** O carro em peças feitas no Blender (arte/carro.py), em dois níveis de detalhe. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Equipe } from '../regras/equipes.ts';
import { COMPOSTOS, type Composto } from '../regras/pneus.ts';
import { pintar } from './pintura.ts';

const RAIO = 0.36;
/** Posição das rodas: dianteira esquerda, dianteira direita, traseira esquerda, traseira direita. */
export const RODAS: readonly (readonly [number, number, number])[] = [[0.8, RAIO, 1.75], [-0.8, RAIO, 1.75], [0.77, RAIO, -1.6], [-0.77, RAIO, -1.6]];
type Peca = 'chassi' | 'dianteira' | 'pneu' | 'aro'; type Nivel = 'perto' | 'longe';
const pecas = new Map<string, THREE.BufferGeometry>();
export async function carregarCarro(): Promise<void> {
  const g = await new GLTFLoader().loadAsync('./modelos/carro.glb');
  g.scene.traverse((o) => { if (o instanceof THREE.Mesh) pecas.set(o.name, o.geometry as THREE.BufferGeometry); });
}
export const peca = (p: Peca, n: Nivel): THREE.BufferGeometry => { const g = pecas.get(`${p}-${n}`); if (!g) throw new Error(`Modelo sem a peça ${p}-${n}`); return g; };

/** Alfa 0 avisa o acabamento que ali não se borra. */
const NITIDO = '#include <opaque_fragment>\ngl_FragColor.a = 0.0;';
const nitido = <T extends THREE.Material>(m: T): T => { m.onBeforeCompile = (x) => { x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', NITIDO); }; m.customProgramCacheKey = () => 'nitido'; return m; };
/** Um material para o carro todo: rugosidade e metal vêm do vértice; o carbono ganha a trama por cálculo e o verniz só cobre a tinta. */
export function materialDoCarro(mapa: THREE.Texture | null, verniz: boolean): THREE.MeshStandardMaterial {
  const base = { vertexColors: true, map: mapa, envMapIntensity: verniz ? 0.3 : 0.6, color: mapa ? '#d6cdc0' : '#ffffff' }, m = verniz ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 0.4, clearcoatRoughness: 0.1 }) : new THREE.MeshStandardMaterial(base);
  m.onBeforeCompile = (x) => {
    x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1; varying vec2 vPbr; varying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = uv1; vLocal = position;');
    x.fragmentShader = x.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPbr; varying vec3 vLocal;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float trama = step(abs(vPbr.x - 0.42), 0.012);
        if (trama > 0.5) { vec2 q = (vLocal.xz + vLocal.y) * 110.0; float some = clamp(1.6 - length(fwidth(q)) * 1.4, 0.0, 1.0); vec2 c = floor(q); float d = mod(c.x + c.y, 4.0) < 2.0 ? 1.0 : 0.0; diffuseColor.rgb *= 1.0 + some * (d - 0.5) * 0.9; }`)
      .replace('#include <opaque_fragment>', NITIDO).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= vPbr.x < 0.34 ? 1.0 : vPbr.x < 0.45 ? 0.35 : 0.0;
        #endif`);
  };
  m.customProgramCacheKey = () => `carro-${verniz}`; return m;
}

/** Todas as rodas da corrida. A cada quadro cada uma entra na lista de perto ou na de longe. */
export class Rodas {
  private readonly grupos: Record<Nivel, { pneu: THREE.InstancedMesh; aro: THREE.InstancedMesh; faixa: THREE.InstancedMesh; n: number }>; private readonly cor = new THREE.Color(); private readonly disco: THREE.InstancedMesh;
  constructor(cena: THREE.Object3D, total: number, sombra: boolean) {
    const mat = materialDoCarro(null, false), tinta = nitido(new THREE.MeshStandardMaterial({ roughness: 0.7 }));
    const faixa = (lados: number): THREE.BufferGeometry => {
      // Dois arcos por lado, com falha, como a marca pintada no pneu.
      const p: number[] = [], nr: number[] = [], ix: number[] = [];
      for (const s of [1, -1]) for (const k of [0, 1]) for (let i = 0; i <= lados; i++) { const a = k * Math.PI + 0.25 + (i / lados) * (Math.PI - 0.5); for (const r of [0.296, 0.316]) { p.push(s * (0.503 - (r - 0.296) * 0.3), Math.sin(a) * r, Math.cos(a) * r); nr.push(s, 0, 0); } if (i) { const b = p.length / 3; if (s > 0) ix.push(b - 4, b - 2, b - 3, b - 3, b - 2, b - 1); else ix.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setIndex(ix); return g; };
    const cria = (n: Nivel, vagas: number): { pneu: THREE.InstancedMesh; aro: THREE.InstancedMesh; faixa: THREE.InstancedMesh; n: number } => {
      const r = { pneu: new THREE.InstancedMesh(peca('pneu', n), mat, vagas), aro: new THREE.InstancedMesh(peca('aro', n), mat, vagas), faixa: new THREE.InstancedMesh(faixa(n === 'perto' ? 26 : 9), tinta, vagas), n: 0 };
      for (const x of [r.pneu, r.aro, r.faixa]) { x.frustumCulled = false; x.castShadow = sombra && x === r.pneu; x.receiveShadow = sombra; cena.add(x); } r.faixa.setColorAt(0, this.cor.set('#fff')); return r; };
    // Em velocidade, os raios viram um disco: evita a roda que parece girar ao contrário.
    const d = new THREE.CircleGeometry(0.225, 30), junta = mergeGeometries([d.clone().rotateY(Math.PI / 2).translate(0.445, 0, 0), d.clone().rotateY(-Math.PI / 2).translate(-0.445, 0, 0)])!;
    this.disco = new THREE.InstancedMesh(junta, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { f: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform float f; void main() { float r = length(u); vec3 c = mix(vec3(0.07), vec3(0.028), smoothstep(0.2, 0.95, r)) + 0.05 * smoothstep(0.05, 0.0, abs(r - 0.93)); if (r < 0.22) discard; gl_FragColor = vec4(c, f * 0.86); }' }), total);
    this.disco.frustumCulled = false; this.disco.renderOrder = 1; cena.add(this.disco);
    this.grupos = { perto: cria('perto', total), longe: cria('longe', total) };
  }
  comecar(): void { this.grupos.perto.n = this.grupos.longe.n = 0; }
  por(n: Nivel, m: THREE.Matrix4, c: Composto): void { const g = this.grupos[n], i = g.n++; g.pneu.setMatrixAt(i, m); if (n === 'perto') this.disco.setMatrixAt(i, m); g.aro.setMatrixAt(i, m); g.faixa.setMatrixAt(i, m); g.faixa.setColorAt(i, this.cor.set(COMPOSTOS[c].cor)); }
  pronto(v: number): void { const k = Math.min(1, Math.max(0, (v - 14) / 26)); (this.disco.material as THREE.ShaderMaterial).uniforms.f!.value = k; this.disco.count = this.grupos.perto.n; this.disco.visible = k > 0 && this.disco.count > 0; this.disco.instanceMatrix.needsUpdate = true; for (const g of [this.grupos.perto, this.grupos.longe]) { for (const x of [g.pneu, g.aro, g.faixa]) { x.count = g.n; x.visible = g.n > 0; x.instanceMatrix.needsUpdate = true; } g.faixa.instanceColor!.needsUpdate = true; } }
  soltar(): void { this.disco.removeFromParent(); this.disco.geometry.dispose(); (this.disco.material as THREE.Material).dispose(); this.disco.dispose(); for (const g of [this.grupos.perto, this.grupos.longe]) { g.faixa.geometry.dispose(); for (const x of [g.pneu, g.aro, g.faixa]) { x.removeFromParent(); (x.material as THREE.Material).dispose(); x.dispose(); } } }
}

export interface Pose { x: number; y: number; z: number; rumo: number; ladeira: number; volante: number; gFrente: number; gLado: number; andou: number; dano: number; /** Onde o bico está durante a troca, a partir do lugar dele. */ bico: readonly [number, number, number]; composto: Composto; /** Metros que o macaco ergue. */ alto: number; /** Metros que cada roda está fora do cubo; negativo esconde. */ roda: number; freando: boolean; /** Perto da câmera: usa o modelo completo. */ perto: boolean }
export class Carro3D {
  readonly grupo = new THREE.Group(); private readonly chassi = new THREE.Group(); private readonly casco: THREE.Mesh; private readonly asa: THREE.Mesh; private readonly luz: THREE.Mesh;
  private rola = 0; private nivel: Nivel = 'perto';
  private readonly m = new THREE.Matrix4(); private readonly l = new THREE.Matrix4(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly q = new THREE.Quaternion(); private readonly p = new THREE.Vector3(); private readonly t = new THREE.Vector3();
  private readonly mat: THREE.MeshStandardMaterial;
  constructor(e: Equipe, numero: number, private readonly rodas: Rodas, sombra: boolean, meu: boolean) {
    this.mat = materialDoCarro(pintar(e, numero, meu ? 2048 : 1024), meu);
    const c = this.casco = new THREE.Mesh(peca('chassi', 'perto'), this.mat); this.asa = new THREE.Mesh(peca('dianteira', 'perto'), this.mat);
    this.luz = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.02).translate(0, 0.355, -2.435), nitido(new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.35, 0.2) })));
    c.castShadow = this.asa.castShadow = sombra; c.receiveShadow = sombra;
    this.chassi.add(c, this.asa, this.luz); this.grupo.add(this.chassi); this.grupo.rotation.order = 'YXZ';
  }
  passar(o: Pose): void {
    this.grupo.position.set(o.x, o.y + o.alto, o.z); this.grupo.rotation.set(-Math.atan(o.ladeira), o.rumo, 0);
    this.chassi.rotation.set(THREE.MathUtils.clamp(-o.gFrente * 0.006, -0.02, 0.03), 0, THREE.MathUtils.clamp(o.gLado * 0.007, -0.03, 0.03)); this.chassi.position.y = 0.0;
    this.asa.rotation.z = o.dano > 0.2 ? o.dano * 0.09 : 0; this.asa.visible = o.dano < 0.75; this.asa.position.set(...o.bico); this.luz.visible = o.freando;
    this.grupo.updateMatrixWorld(true); this.rola = (this.rola + o.andou / RAIO) % (Math.PI * 2);
    const n: Nivel = o.perto ? 'perto' : 'longe'; if (n !== this.nivel) { this.nivel = n; this.casco.geometry = peca('chassi', n); this.asa.geometry = peca('dianteira', n); }
    if (o.roda < 0) return;
    RODAS.forEach(([x, y, z], i) => {
      const s = Math.sign(x), largo = i < 2 ? 0.31 : 0.4;
      this.e.set(this.rola, i < 2 ? o.volante : 0, 0, 'YXZ'); this.q.setFromEuler(this.e);
      this.t.set(largo, 1, 1);
      this.l.compose(this.p.set(x + s * Math.max(0, o.roda), y, z), this.q, this.t); this.rodas.por(n, this.m.multiplyMatrices(this.grupo.matrixWorld, this.l), o.composto);
    });
  }
  soltar(): void { this.grupo.removeFromParent(); this.mat.map?.dispose(); this.mat.dispose(); this.luz.geometry.dispose(); (this.luz.material as THREE.Material).dispose(); }
}
