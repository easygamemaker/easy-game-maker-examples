/** Árvores de copa cheia: perto, cartões de folha com luz de esfera; longe, dois retratos cruzados da mesma árvore. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sorteio } from '../regras/comum.ts';
import { tex } from './texturas.ts';

const ALTO = 9.4, LARGO = 8.4, PERTO = 135, VAGAS = 150;
/** Uma árvore em triângulos. A cor do vértice escurece o miolo e a parte de baixo da copa. */
export function modelar(semente: number): THREE.BufferGeometry {
  const a = sorteio(semente), pos: number[] = [], nor: number[] = [], uv: number[] = [], cor: number[] = [], centro = new THREE.Vector3(0, 5.7, 0), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  const tronco = (de: THREE.Vector3, ate: THREE.Vector3, r0: number, r1: number): THREE.BufferGeometry => {
    const d = ate.clone().sub(de), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((de.x + ate.x) / 2, (de.y + ate.y) / 2, (de.z + ate.z) / 2).toNonIndexed(), k = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: k * 2 }, (_, i) => (i % 2 ? 0.991 : 0.009)), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: k * 3 }, (_, i) => [0.075, 0.05, 0.034][i % 3]!), 3)); return g; };
  const nos = Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * 6.28 + a(), r = i === 7 ? 0 : 1.75 + a() * 0.75; return new THREE.Vector3(Math.cos(t) * r, i === 7 ? 7.6 : 4.4 + a() * 2.3, Math.sin(t) * r); });
  const partes = [tronco(new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0.12, 3.6, 0.05), 0.33, 0.19), ...nos.slice(0, 5).map((q) => tronco(new THREE.Vector3(0.1, 2.9 + a(), 0.05), q, 0.13, 0.05))];
  for (const no of nos) for (let k = 0; k < 11; k++) {
    // Cada cartão fica na casca de uma bola de folhas e olha mais ou menos para fora.
    n.set(a() - 0.5, a() - 0.38, a() - 0.5).normalize(); p.copy(no).addScaledVector(n, 1.0 + a() * 0.4); const olha = n.clone().add(new THREE.Vector3(a() - 0.5, a() - 0.5, a() - 0.5).multiplyScalar(1.3)).normalize();
    u.set(0, 1, 0).cross(olha); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); v.copy(olha).cross(u); const giro = a() * 6.28, t = 0.92 + a() * 0.5, q = Math.floor(a() * 4), u0 = (q % 2) * 0.5 + 0.03, v0 = (q > 1 ? 0 : 0.5) + 0.03, w = 0.44;
    const dir = u.clone().multiplyScalar(Math.cos(giro)).addScaledVector(v, Math.sin(giro)), cima = v.clone().multiplyScalar(Math.cos(giro)).addScaledVector(u, -Math.sin(giro));
    const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => p.clone().addScaledVector(dir, x! * t).addScaledVector(cima, y! * t));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const c = cantos[i]!, fora = c.clone().sub(centro), dist = Math.min(1, fora.length() / 4), luz = (0.42 + 0.58 * dist ** 1.4) * (0.72 + 0.28 * Math.min(1, Math.max(0, (c.y - 3) / 5))); fora.normalize().lerp(n, 0.45).normalize();
      pos.push(c.x, c.y, c.z); nor.push(fora.x, fora.y + 0.15, fora.z); uv.push(u0 + (i === 1 || i === 2 ? w : 0), v0 + (i > 1 ? w : 0)); cor.push(luz, luz, luz);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, d, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(d, s));
  return mergeGeometries([...partes, g])!;
}
/** Folha vista pelas costas recebe a mesma luz da frente. */
const semVirar = <T extends THREE.MeshStandardMaterial>(m: T): T => { m.onBeforeCompile = (x) => { x.fragmentShader = x.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'folha'; return m; };

/** O que muda de uma espécie para outra. */
export interface Modelo { readonly g: THREE.BufferGeometry; readonly mapa: THREE.Texture; readonly alto: number; readonly largo: number; /** Altura do meio da copa. */ readonly copa: number; readonly fundo: string }
export const arvore = (semente: number): Modelo => ({ g: modelar(semente), mapa: tex('folhas'), alto: ALTO, largo: LARGO, copa: 3.5, fundo: '#2c3a12' });
function retratar(r: THREE.WebGLRenderer, { g, mapa, alto, largo, fundo }: Modelo): THREE.WebGLRenderTarget {
  const alvo = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.OrthographicCamera(-largo / 2, largo / 2, alto, 0, 0.1, 40), s = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ map: mapa, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
  c.position.set(0, 0, 20); s.add(new THREE.Mesh(g, m)); const antes = r.getClearColor(new THREE.Color()), alfa = r.getClearAlpha(); r.setClearColor(fundo, 0); r.setRenderTarget(alvo); r.clear(); r.render(s, c); r.setRenderTarget(null); r.setClearColor(antes, alfa); m.dispose(); return alvo;
}
export interface Arvore { readonly x: number; readonly y: number; readonly z: number; readonly giro: number; readonly escala: number; readonly cor: THREE.Color }
export class Arvores {
  private readonly perto: THREE.InstancedMesh; private readonly longe: THREE.InstancedMesh; private readonly foto: THREE.WebGLRenderTarget; private readonly m = new THREE.Object3D(); private ux = Infinity; private uz = Infinity;
  constructor(r: THREE.WebGLRenderer, private readonly grupo: THREE.Object3D, private readonly todas: readonly Arvore[], sombra: boolean, private readonly leve: boolean, modelo = arvore(5)) {
    const { g, alto, largo, copa, mapa } = modelo, h = [0, Math.PI / 2].map((a) => { const q = new THREE.PlaneGeometry(largo, alto).translate(0, alto / 2, 0).rotateY(a), n = q.getAttribute('normal'), p = q.getAttribute('position'); for (let i = 0; i < 4; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) - copa, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y + 0.2, v.z); } return q; });
    this.foto = retratar(r, modelo); const base = { roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.8 } as const;
    this.perto = new THREE.InstancedMesh(g, semVirar(new THREE.MeshStandardMaterial({ ...base, map: mapa, vertexColors: true, alphaTest: 0.42 })), leve ? 1 : VAGAS);
    this.longe = new THREE.InstancedMesh(mergeGeometries(h)!, semVirar(new THREE.MeshStandardMaterial({ ...base, map: this.foto.texture, alphaTest: 0.35 })), todas.length);
    this.perto.castShadow = sombra; for (const x of [this.perto, this.longe]) { x.frustumCulled = false; x.setColorAt(0, new THREE.Color('#fff')); grupo.add(x); }
  }
  private por(m: THREE.InstancedMesh, i: number, a: Arvore): void { this.m.position.set(a.x, a.y, a.z); this.m.rotation.y = a.giro; this.m.scale.setScalar(a.escala); this.m.updateMatrix(); m.setMatrixAt(i, this.m.matrix); m.setColorAt(i, a.cor); }
  /** Refaz as duas listas quando a câmera anda 9 m. */
  passar(x: number, z: number): void {
    if (Math.hypot(x - this.ux, z - this.uz) < 9) return; this.ux = x; this.uz = z; let p = 0, l = 0;
    for (const a of this.todas) { if (!this.leve && p < VAGAS && (a.x - x) ** 2 + (a.z - z) ** 2 < PERTO * PERTO) this.por(this.perto, p++, a); else this.por(this.longe, l++, a); }
    for (const [m, n] of [[this.perto, p], [this.longe, l]] as const) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
  }
  soltar(): void { this.foto.dispose(); for (const m of [this.perto, this.longe]) { this.grupo.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } }
}
