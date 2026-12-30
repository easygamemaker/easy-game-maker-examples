/** Desenha todos os mecânicos em duas chamadas (perto e longe): os ossos vão numa textura e cada pessoa lê a sua linha. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeAttributes } from 'three/addons/utils/BufferGeometryUtils.js';
import { EQUIPES } from '../regras/equipes.ts';
import { OSSOS } from './corpo.ts';

interface Modelo { readonly perto: THREE.BufferGeometry; readonly longe: THREE.BufferGeometry; readonly cor: THREE.Texture; readonly normal: THREE.Texture; readonly repouso: readonly THREE.Vector3[] }
let modelo: Modelo | null = null;
export async function carregarMecanico(): Promise<void> {
  // As texturas ficam fora do modelo: embutidas, viram endereços blob:, que a política de segurança do Play bloqueia.
  const pinta = async (n: string, cor: boolean): Promise<THREE.Texture> => { const t = await new THREE.TextureLoader().loadAsync(`./modelos/mecanico-${n}.webp`); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (cor) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [g, cor, normal] = await Promise.all([new GLTFLoader().loadAsync('./modelos/mecanico.glb'), pinta('cor', true), pinta('normal', false)]), malha = (n: string): THREE.Mesh => g.scene.getObjectByName(n) as THREE.Mesh;
  const cena = g.parser.json.scenes[0].extras as { repouso: [number, number, number][] };
  modelo = { perto: malha('perto').geometry, longe: malha('longe').geometry, cor, normal, repouso: cena.repouso.map((v) => new THREE.Vector3(...v)) };
}
export const repouso = (): readonly THREE.Vector3[] => { if (!modelo) throw new Error('Mecânico não carregado'); return modelo.repouso; };

const LARGO = OSSOS.length * 3, PERTO = 15;
const PELE = `
  attribute vec4 _ossos; attribute vec4 _pesos; attribute float linha; attribute float time; uniform sampler2D uOssos; varying vec3 vCorpo; varying float vCabeca; varying float vTime;
  mat4 osso(float i) { int c = int(i + 0.5) * 3, l = int(linha + 0.5); vec4 a = texelFetch(uOssos, ivec2(c, l), 0), b = texelFetch(uOssos, ivec2(c + 1, l), 0), d = texelFetch(uOssos, ivec2(c + 2, l), 0); return mat4(a.x, b.x, d.x, 0.0, a.y, b.y, d.y, 0.0, a.z, b.z, d.z, 0.0, a.w, b.w, d.w, 1.0); }
  mat4 pele() { return osso(_ossos.x) * _pesos.x + osso(_ossos.y) * _pesos.y + osso(_ossos.z) * _pesos.z + osso(_ossos.w) * _pesos.w; }`;
/** Troca a posição e a normal do vértice pelas do corpo em movimento, já no mundo. */
function vestir(x: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, ossos: THREE.IUniform): void {
  x.uniforms.uOssos = ossos;
  x.vertexShader = x.vertexShader.replace('#include <common>', `#include <common>\n${PELE}`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mat3(pele()) * normal);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
    .replace('#include <begin_vertex>', 'vec3 transformed = (pele() * vec4(position, 1.0)).xyz; vCorpo = position; vTime = time; vCabeca = step(1.5, position.y);');
}
/** Os nomes das equipes numa folha só, para as costas do macacão. */
function nomes(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64 * EQUIPES.length; const p = c.getContext('2d')!; p.fillStyle = '#fff'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = '800 56px "Saira Extra Condensed", sans-serif';
  EQUIPES.forEach((e, i) => p.fillText(e.nome.toUpperCase(), 256, i * 64 + 34, 500)); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}
export class Tropa {
  readonly dados: Float32Array; private readonly ossos: THREE.DataTexture; private readonly malhas: readonly THREE.Mesh[]; private readonly linhas: readonly THREE.InstancedBufferAttribute[]; private readonly times: readonly THREE.InstancedBufferAttribute[]; private readonly folha = nomes(); private quadros = 0;
  constructor(cena: THREE.Object3D, readonly total: number, sombra: boolean, leve: boolean) {
    if (!modelo) throw new Error('Mecânico não carregado'); const mo = modelo;
    this.dados = new Float32Array(LARGO * 4 * total); this.ossos = new THREE.DataTexture(this.dados, LARGO, total, THREE.RGBAFormat, THREE.FloatType); this.ossos.needsUpdate = true; const ossos = { value: this.ossos };
    const cores = EQUIPES.map((e) => new THREE.Color(e.cor)), detalhes = EQUIPES.map((e) => new THREE.Color(e.detalhe)), n = EQUIPES.length;
    // Sem placa de vídeo, o fosco simples; a troca automática de materiais perderia os ossos.
    const mat = leve ? new THREE.MeshLambertMaterial({ map: mo.cor }) : new THREE.MeshStandardMaterial({ map: mo.cor, normalMap: mo.normal, roughness: 0.82, envMapIntensity: 0.8 });
    mat.onBeforeCompile = (x: THREE.WebGLProgramParametersWithUniforms) => {
      vestir(x, ossos); Object.assign(x.uniforms, { uCor: { value: cores }, uDetalhe: { value: detalhes }, uNomes: { value: this.folha } });
      x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCorpo; varying float vCabeca; varying float vTime; uniform vec3 uCor[${n}]; uniform vec3 uDetalhe[${n}]; uniform sampler2D uNomes;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          int k = int(vTime + 0.5); vec3 tom = uCor[k], det = uDetalhe[k]; float claro = smoothstep(0.12, 0.45, diffuseColor.g), lado = abs(vCorpo.x);
          // Ombros e faixa lateral da perna na segunda cor; faixa no capacete.
          float ombros = smoothstep(1.335, 1.345, vCorpo.y) * step(vCorpo.y, 1.5), perna = step(vCorpo.y, 0.86) * smoothstep(0.012, 0.0, abs(vCorpo.z + 0.02) - 0.018) * step(0.12, lado), faixa = vCabeca * step(lado, 0.035);
          vec3 pano = mix(tom, det, max(max(ombros, perna), faixa));
          if (vCorpo.z < -0.02 && vCorpo.y > 1.14 && vCorpo.y < 1.29 && lado < 0.21) { vec2 q = vec2(0.5 - vCorpo.x / 0.42, (1.29 - vCorpo.y) / 0.15); pano = mix(pano, mix(vec3(1.0), vec3(0.02), step(0.5, dot(tom, vec3(0.3, 0.59, 0.11)))), texture2D(uNomes, vec2(q.x, (vTime + q.y) / ${n.toFixed(1)})).a); }
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.7, diffuseColor.rgb * pano * 1.12, claro);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, vCabeca);')
        // Alfa 0: nítidos no borrão, como os carros.
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;');
    };
    mat.customProgramCacheKey = () => 'tropa'; const fundo = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); fundo.onBeforeCompile = (x) => vestir(x, ossos); fundo.customProgramCacheKey = () => 'tropa-fundo';
    // Os dois níveis moram na mesma malha: de perto, a sombra usa a parte simples.
    const np = mo.perto.index!.count, nl = mo.longe.index!.count, vp = mo.perto.getAttribute('position').count, idx = new Uint16Array(np + nl); idx.set(mo.perto.index!.array); for (let i = 0; i < nl; i++) idx[np + i] = mo.longe.index!.getX(i) + vp;
    const indice = new THREE.BufferAttribute(idx, 1), atributos = Object.keys(mo.perto.attributes).map((k) => [k, mergeAttributes([mo.perto.getAttribute(k) as THREE.BufferAttribute, mo.longe.getAttribute(k) as THREE.BufferAttribute])!] as const);
    const cria = (perto: boolean): THREE.Mesh => { const i = new THREE.InstancedBufferGeometry(); i.index = indice; for (const [k, a] of atributos) i.setAttribute(k, a); i.setDrawRange(perto ? 0 : np, perto ? np : nl); i.setAttribute('linha', new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage)); i.setAttribute('time', new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage)); i.instanceCount = 0; const m = new THREE.Mesh(i, mat); m.frustumCulled = false; m.receiveShadow = sombra; m.castShadow = sombra && perto; m.onBeforeShadow = () => i.setDrawRange(np, nl); m.onAfterShadow = () => i.setDrawRange(0, np); m.customDepthMaterial = fundo; m.visible = false; cena.add(m); return m; };
    this.malhas = [cria(true), cria(false)]; this.linhas = this.malhas.map((m) => m.geometry.getAttribute('linha') as THREE.InstancedBufferAttribute); this.times = this.malhas.map((m) => m.geometry.getAttribute('time') as THREE.InstancedBufferAttribute);
  }
  mudou(): void { this.ossos.needsUpdate = true; }
  /** Separa quem está perto de quem está longe da câmera. `leve` usa só o modelo simples. */
  listar(quem: readonly { linha: number; time: number; x: number; z: number }[], olho: THREE.Vector3, leve: boolean): void {
    // Nos primeiros quadros todos contam como perto: a placa prepara ali, antes da corrida, tudo o que a parada vai usar.
    const aquece = this.quadros < 3; if (quem.length) this.quadros++; const n = [0, 0];
    // Só a equipe mais próxima usa o modelo detalhado: duas ao mesmo tempo dobrariam o peso do box.
    let menor = PERTO * PERTO, dona = -1; for (const p of quem) { const d = (p.x - olho.x) ** 2 + (p.z - olho.z) ** 2; if (d < menor) { menor = d; dona = p.time; } }
    for (const p of quem) { const k = !leve && (aquece || p.time === dona) ? 0 : 1, i = n[k]!++; this.linhas[k]!.setX(i, p.linha); this.times[k]!.setX(i, p.time); }
    this.malhas.forEach((m, k) => { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n[k]!; m.visible = n[k]! > 0; this.linhas[k]!.needsUpdate = this.times[k]!.needsUpdate = true; });
  }
  soltar(): void { this.ossos.dispose(); this.folha.dispose(); const m = this.malhas[0]!; (m.material as THREE.Material).dispose(); m.customDepthMaterial!.dispose(); for (const x of this.malhas) { x.removeFromParent(); const g = x.geometry as THREE.InstancedBufferGeometry; g.deleteAttribute('linha'); g.dispose(); } }
}
