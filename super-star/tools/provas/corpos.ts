// Prova de peso: 23 corpos animados, sombra, torcida e estádio de mentira com o orçamento do plano.
// ?corpos=23&torcida=12000&estadio=200000&sombra=1&firmar=6&cam=tv|perto&escala=1
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Movimentos, criarPose, misturar, type Pose } from '../../src/anim/movimentos.ts';
import { Esqueleto } from '../../src/anim/esqueleto.ts';
import { vestir } from '../../src/cena/atleta.ts';

const par = new URLSearchParams(location.search), num = (k: string, d: number): number => +(par.get(k) ?? d);
const N = num('corpos', 23), FIRMAR = num('firmar', 6), TV = (par.get('cam') ?? 'tv') === 'tv', W = 1280, H = 720;
const g = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
g.setPixelRatio(num('escala', 1)); g.setSize(W, H); document.body.append(g.domElement);
g.toneMapping = T.ACESFilmicToneMapping; g.shadowMap.enabled = num('sombra', 1) > 0; g.shadowMap.type = T.PCFShadowMap; g.info.autoReset = false;
const cena = new T.Scene(); cena.background = new T.Color('#9cc3e6'); cena.add(new T.HemisphereLight('#dfeeff', '#4a5a34', 1.6));
const sol = new T.DirectionalLight('#fff1d8', 3); sol.position.set(30, 45, 20); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.03;
Object.assign(sol.shadow.camera, { left: -45, right: 45, top: 32, bottom: -32, near: 1, far: 130 }); cena.add(sol);
const cam = new T.PerspectiveCamera(TV ? 22 : 38, W / H, 0.1, 400);
if (TV) { cam.position.set(0, 20, 62); cam.lookAt(0, 0, 4); } else { cam.position.set(0, 2.6, 13); cam.lookAt(0, 1, 0); }

// Gramado com faixas de corte.
const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d')!; for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#3f7a2c' : '#4a8a34'; x.fillRect(i * 51.2, 0, 52, 64); }
const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
const chao = new T.Mesh(new T.PlaneGeometry(125, 84), new T.MeshStandardMaterial({ map: tx, roughness: 0.95 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);
// Estádio de mentira: peças repetidas até dar o número pedido de triângulos, em 8 comandos de desenho.
const PECAS = Math.round(num('estadio', 200000) / 12), lote = Math.ceil(PECAS / 8), m4 = new T.Matrix4(); let feito = 0;
for (let k = 0; k < 8 && feito < PECAS; k++) { const im = new T.InstancedMesh(new T.BoxGeometry(0.46, 0.42, 0.5), new T.MeshStandardMaterial({ color: ['#c33', '#a22', '#888', '#777'][k % 4]!, roughness: 0.8 }), lote); for (let i = 0; i < lote; i++, feito++) { const f = Math.floor(feito / 220); im.setMatrixAt(i, m4.makeTranslation(((feito % 220) - 110) * 0.5, 1 + f * 0.42, -44 - f * 0.8)); } cena.add(im); }
// Torcida: dois triângulos por pessoa, balanço na placa de vídeo.
const G = num('torcida', 12000), rosto = document.createElement('canvas'); rosto.width = 64; rosto.height = 128; const y = rosto.getContext('2d')!; y.fillStyle = '#c96'; y.beginPath(); y.arc(32, 20, 13, 0, 7); y.fill(); y.fillStyle = '#fff'; y.fillRect(12, 36, 40, 88);
const gente = new T.InstancedMesh(new T.PlaneGeometry(0.5, 1.1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(rosto), alphaTest: 0.5 }), Math.max(1, G)), u = { tempo: { value: 0 } }, cor = new T.Color();
(gente.material as T.MeshBasicMaterial).onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform float tempo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fase = instanceMatrix[3].x * 7.0 + instanceMatrix[3].z * 3.0; transformed.y += abs(sin(tempo * 5.0 + fase)) * 0.1;'); };
for (let i = 0; i < G; i++) { const f = Math.floor(i / 220); gente.setMatrixAt(i, m4.makeTranslation(((i % 220) - 110) * 0.5, 1.8 + f * 0.42, -43.7 - f * 0.8)); gente.setColorAt(i, cor.setHSL((i * 0.618) % 1, 0.6, 0.55)); } gente.count = G; gente.frustumCulled = false; cena.add(gente);

const mov = await Movimentos.abrir('/tools/.cache/basquete.bin'), leitor = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const moldes = await Promise.all(['bento', 'duda', 'tiao', 'nando'].map((n) => leitor.loadAsync(`/tools/.cache/${n}-niveis.glb`)));
for (const m of moldes) { const feitas = new Set<T.Material>(); m.scene.traverse((o) => { const s = o as T.SkinnedMesh; if (s.isSkinnedMesh && !feitas.has(s.material as T.Material)) { vestir(s); feitas.add(s.material as T.Material); } }); }
interface Corpo { raiz: T.Group; esq: Esqueleto; niveis: T.SkinnedMesh[]; a: Pose; b: Pose; m: Pose; r: number; ang: number; t: number; f: number; cx: number; cz: number }
const corpos: Corpo[] = Array.from({ length: N }, (_, i) => {
  const raiz = new T.Group(), copia = clone(moldes[i % 4]!.scene); raiz.add(copia); cena.add(raiz); const niveis: T.SkinnedMesh[] = [];
  copia.traverse((o) => { const s = o as T.SkinnedMesh; if (s.isSkinnedMesh) { s.castShadow = true; s.frustumCulled = false; niveis[+s.name.slice(-1)] = s; } }); copia.updateMatrixWorld(true);
  return { raiz, esq: new Esqueleto(raiz, niveis[0]!), niveis, a: criarPose(), b: criarPose(), m: criarPose(), r: 3 + (i % 4), ang: i * 1.7, t: i * 0.13, f: (i % 5) / 5, cx: TV ? ((i * 7.3) % 40) - 20 : ((i % 6) - 2.5) * 2, cz: TV ? ((i * 11.9) % 34) - 17 : -Math.floor(i / 6) * 4 };
});
const PAS = { x: 0, z: 1, k: 1 }; let q = 0;
function passo(dt: number): void {
  corpos.forEach((o, i) => {
    o.t += dt; const vel = 4.5, raio = TV ? o.r : 1.2; o.ang += (vel / raio) * dt * (TV ? 1 : 0.4);
    o.raiz.position.set(o.cx + Math.cos(o.ang) * raio, 0, o.cz + Math.sin(o.ang) * raio); o.raiz.rotation.y = -o.ang;
    const longe = cam.position.distanceTo(o.raiz.position) * Math.tan(cam.fov * Math.PI / 360), nivel = longe < 3 ? 0 : longe < 9 ? 1 : 2;
    o.niveis.forEach((m, k) => { m.visible = k === nivel; });
    // Os distantes atualizam em metade dos quadros.
    if (i >= FIRMAR && (q + i) % 2) return;
    const ta = o.t * mov.clipe('trote').dur, tb = o.t * mov.clipe('correr').dur; mov.ler('trote', ta, o.a); mov.ler('correr', tb, o.b); misturar(o.m, o.a, o.b, o.f); o.esq.vestir(o.m);
    if (i < FIRMAR) { PAS.x = -Math.sin(o.ang); PAS.z = Math.cos(o.ang); o.esq.firmarPes(o.m, dt, PAS); }
  });
  q++; u.tempo.value += dt;
}
const pc = (l: number[], f: number): number => +[...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * f)]!.toFixed(2);
async function medir(seg: number): Promise<unknown> {
  const quadros: number[] = [], conta: number[] = [], desenho: number[] = []; let ant = performance.now(); const fim = ant + (seg + 1) * 1000, ini = ant + 1000;
  await new Promise<void>((ok) => { const f = (): void => {
    const t = performance.now(), dt = t - ant; ant = t; passo(Math.min(0.05, dt / 1000)); const t1 = performance.now(); g.info.reset(); g.render(cena, cam); const t2 = performance.now();
    if (t > ini) { quadros.push(dt); conta.push(t1 - t); desenho.push(t2 - t1); } if (t < fim) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  const gl = g.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
  return { fps: +(quadros.length / seg).toFixed(1), quadro95: pc(quadros, 0.95), animar: pc(conta, 0.5), desenhar: pc(desenho, 0.5), triangulos: g.info.render.triangles, comandos: g.info.render.calls, niveis: [0, 1, 2].map((k) => corpos.filter((o) => o.niveis[k]!.visible).length), placa: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?' };
}
passo(1 / 60); g.render(cena, cam); Object.assign(window, { pronto: true, medir });
