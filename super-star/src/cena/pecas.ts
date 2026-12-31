/** As peças do estádio que não são arquibancada: bancos, túnel, camarotes, telões, faixas e refletores. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NUCLEO, TETO } from './sol.ts';

/** Pinta uma geometria inteira de uma cor, para várias peças dividirem um só desenho. */
export function pintar(g: THREE.BufferGeometry, cor: string): THREE.BufferGeometry { const c = new THREE.Color(cor), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const caixa = (x: number, y: number, z: number, cor: string, px = 0, py = 0, pz = 0): THREE.BufferGeometry => pintar(new THREE.BoxGeometry(x, y, z).translate(px, py, pz), cor);
function sentado(camisa: string, pele: string, x: number): THREE.BufferGeometry {
  return mergeGeometries([pintar(new THREE.CapsuleGeometry(0.2, 0.36, 3, 8).translate(x, 0.88, -0.2), camisa), pintar(new THREE.SphereGeometry(0.115, 8, 6).translate(x, 1.34, -0.16), pele), pintar(new THREE.SphereGeometry(0.122, 8, 5, 0, 7, 0, 1.4).translate(x, 1.36, -0.18), '#15120f'), caixa(0.34, 0.16, 0.46, '#20242c', x, 0.55, 0.06), caixa(0.32, 0.5, 0.15, '#20242c', x, 0.25, 0.26)]);
}
/** Fundo do lado oposto ao da câmera de TV: onde ficam os bancos e o túnel. */
const FUNDO = -(NUCLEO.z + 14.6), PELES = ['#8a5a40', '#c99070', '#5a3524', '#dcae90', '#a06c4c'];
export function bancos(cores: readonly [string, string]): THREE.Group {
  const g = new THREE.Group(), vidro = new THREE.MeshBasicMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), arco = new THREE.CylinderGeometry(1.5, 1.5, 8.4, 10, 1, true, Math.PI * 0.95, Math.PI * 0.62).rotateZ(Math.PI / 2);
  for (const [i, cor] of cores.entries()) {
    const x = i ? 11 : -11, partes = [caixa(8.4, 0.08, 1.7, '#30353e', 0, 0.04, 0), caixa(8.4, 2, 0.07, '#30353e', 0, 1, -0.8), caixa(0.07, 2, 1.5, '#e3e6ea', -4.2, 1, -0.05), caixa(0.07, 2, 1.5, '#e3e6ea', 4.2, 1, -0.05), caixa(8.4, 0.1, 1.9, '#e3e6ea', 0, 2.05, 0.1), caixa(8, 0.12, 0.5, '#15181d', 0, 0.42, -0.25), ...Array.from({ length: 9 }, (_, k) => sentado(k < 7 ? cor : '#20242c', PELES[(k * 3 + i) % 5]!, -3.6 + k * 0.9))];
    const m = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshLambertMaterial({ vertexColors: true })), v = new THREE.Mesh(arco, vidro); v.position.y = 0.95; m.add(v); m.position.set(x, 0, FUNDO); g.add(m);
  }
  return g;
}
/** Túnel sanfonado por onde os times entram. */
export function tunel(cor: string): THREE.Mesh {
  const l: THREE.BufferGeometry[] = [caixa(3.2, 0.02, 5, '#23262c', 0, 0.02, 0), pintar(new THREE.PlaneGeometry(3.2, 2.5).translate(0, 1.25, -2.3), '#050608')];
  for (let i = 0; i < 9; i++) l.push(pintar(new THREE.TorusGeometry(1.62, 0.1, 5, 14, Math.PI).scale(1, 0.72, 1).translate(0, 1.35, 2.2 - i * 0.55), i % 2 ? '#e9ecef' : cor), caixa(0.16, 1.35, 0.5, i % 2 ? '#e9ecef' : cor, -1.62, 0.67, 2.2 - i * 0.55), caixa(0.16, 1.35, 0.5, i % 2 ? '#e9ecef' : cor, 1.62, 0.67, 2.2 - i * 0.55));
  l.push(pintar(new THREE.CylinderGeometry(1.7, 1.7, 5, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.72, 1).translate(0, 1.35, 0), '#dfe3e8'));
  const m = new THREE.Mesh(mergeGeometries(l.map((g) => { g.deleteAttribute('uv'); return g; })), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(0, 0, FUNDO - 0.6); return m;
}
/** Seis metros de camarotes: vidro, gente conversando e luz de dentro. */
export function texturaDosCamarotes(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d')!; x.fillStyle = '#191c22'; x.fillRect(0, 0, 512, 160);
  for (let i = 0; i < 2; i++) {
    const e = i * 256 + 8, g = x.createLinearGradient(0, 14, 0, 150); g.addColorStop(0, i ? '#ffe3ad' : '#f2dcc0'); g.addColorStop(0.35, i ? '#a9793f' : '#8d7258'); g.addColorStop(1, '#2a1f18'); x.fillStyle = g; x.fillRect(e, 14, 240, 136); x.fillStyle = '#fff4d8'; for (let k = 0; k < 4; k++) x.fillRect(e + 24 + k * 56, 22, 26, 4);
    for (let k = 0; k < 6; k++) { const px = e + 26 + k * 38 + ((k * 17 + i * 9) % 13), h = 62 + ((k * 23 + i * 31) % 18); x.fillStyle = ['#1d1f27', '#33261f', '#22303a'][(k + i) % 3]!; x.beginPath(); x.ellipse(px, 156 - h / 2, 13, h / 2, 0, 0, 7); x.fill(); x.beginPath(); x.arc(px, 150 - h, 8, 0, 7); x.fill(); }
    x.fillStyle = 'rgb(210 230 245 / .13)'; x.beginPath(); x.moveTo(e + 40, 14); x.lineTo(e + 96, 14); x.lineTo(e + 30, 150); x.lineTo(e, 150); x.lineTo(e, 100); x.fill(); x.fillStyle = '#d5dadf'; x.fillRect(e + 118, 14, 4, 136); x.fillRect(e, 128, 240, 3);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Letra que se lê sobre o pano: a do clube quando contrasta, senão claro no escuro ou escuro no claro. */
const letraLegivel = (fundo: string, letra: string): string => { const l = (c: string): number => { const k = new THREE.Color(c); return Math.sqrt(k.r * 0.3 + k.g * 0.59 + k.b * 0.11); }; return Math.abs(l(fundo) - l(letra)) > 0.4 ? letra : l(fundo) > 0.6 ? '#17191d' : '#f3f1e4'; };
/** Faixa de pano da torcida, com o nome do clube. */
export function texturaDaFaixa(nome: string, fundo: string, cor: string): THREE.CanvasTexture {
  const letra = letraLegivel(fundo, cor);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d')!; x.fillStyle = fundo; x.fillRect(0, 0, 1024, 96); x.fillStyle = letra; x.fillRect(0, 6, 1024, 4); x.fillRect(0, 86, 1024, 4); x.font = '400 66px Anton, "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nome.toUpperCase(), 512, 51, 960); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Os dois telões, com o placar da partida. */
export class Telao {
  readonly grupo = new THREE.Group(); private readonly c = document.createElement('canvas'); private readonly t: THREE.CanvasTexture; private ultimo = '';
  constructor(x: number, y: number, postes: boolean) {
    this.c.width = 512; this.c.height = 224; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    const luz = new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false }), moldura = new THREE.MeshLambertMaterial({ color: '#16191f' }), tela = new THREE.PlaneGeometry(13, 5.7), fundo = new THREE.BoxGeometry(13.6, 6.3, 0.7), poste = new THREE.BoxGeometry(0.6, y, 0.6);
    for (const s of [-1, 1]) { const g = new THREE.Group(), f = new THREE.Mesh(fundo, moldura), v = new THREE.Mesh(tela, luz); v.position.z = 0.37; g.add(f, v); if (postes) for (const k of [-4.5, 4.5]) { const p = new THREE.Mesh(poste, moldura); p.position.set(k, -y / 2, -0.4); g.add(p); } g.position.set(s * x, y, 0); g.rotation.set(0, -s * Math.PI / 2, 0); this.grupo.add(g); }
  }
  mostrar(a: { sigla: string; cor: string }, b: { sigla: string; cor: string }, placar: readonly number[], relogio: string): void {
    const chave = `${a.sigla}${a.cor}${b.sigla}${b.cor}${placar.join()}${relogio}`; if (chave === this.ultimo) return; this.ultimo = chave; const x = this.c.getContext('2d')!; x.fillStyle = '#0a1620'; x.fillRect(0, 0, 512, 224); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const [k, t] of [a, b].entries()) { const e = k ? 356 : 16; x.fillStyle = t.cor; x.fillRect(e, 18, 140, 14); x.fillStyle = '#f3f1e4'; x.font = '400 70px Anton, sans-serif'; x.fillText(t.sigla, e + 70, 82, 136); x.fillStyle = '#ffd23f'; x.font = '400 104px Anton, sans-serif'; x.fillText(String(placar[k]), k ? 306 : 206, 86); }
    x.fillStyle = '#f3f1e4'; x.fillRect(247, 80, 18, 8); x.font = '400 58px Anton, sans-serif'; x.fillText(relogio, 256, 184); this.t.needsUpdate = true;
  }
  soltar(): void { this.t.dispose(); }
}
let halo: THREE.CanvasTexture | null = null;
function texturaDoHalo(): THREE.CanvasTexture { if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgb(255 255 255 / 1)'); g.addColorStop(0.18, 'rgb(230 240 255 / .5)'); g.addColorStop(0.5, 'rgb(200 220 255 / .1)'); g.addColorStop(1, 'rgb(200 220 255 / 0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); halo = new THREE.CanvasTexture(c); halo.userData.compartilhada = true; return halo; }
/** Lâmpadas e o clarão em volta delas. `forca` 0 apaga. */
export class Refletores {
  readonly grupo = new THREE.Group(); private readonly lampada = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }); private readonly clarao = new THREE.PointsMaterial({ map: texturaDoHalo(), size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#dfeaff' }); private readonly pontos: THREE.Points;
  constructor(lugares: readonly THREE.Vector3[], torres: boolean) {
    const mira = new THREE.Object3D(), lampadas: THREE.Matrix4[] = [], halos: number[] = [], aco: THREE.BufferGeometry[] = [];
    for (const p of lugares) {
      mira.position.copy(p); mira.lookAt(0, 0, 0); mira.updateMatrix(); if (!torres) { lampadas.push(mira.matrix.clone()); halos.push(p.x, p.y, p.z); continue; }
      const giro = Math.atan2(-p.x, -p.z); aco.push(new THREE.BoxGeometry(8.4, 6, 0.4).applyMatrix4(mira.matrix).toNonIndexed()); for (const s of [-1, 1]) aco.push(new THREE.CylinderGeometry(0.28, 0.6, p.y, 6).translate(s * 1.3, p.y / 2, -0.6).rotateY(giro).translate(p.x, 0, p.z).toNonIndexed()); for (let y = 4; y < p.y - 4; y += 4) aco.push(new THREE.BoxGeometry(3, 0.2, 0.2).rotateZ(y % 8 ? 0.7 : -0.7).translate(0, y, -0.6).rotateY(giro).translate(p.x, 0, p.z).toNonIndexed());
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) lampadas.push(new THREE.Matrix4().multiplyMatrices(mira.matrix, new THREE.Matrix4().makeTranslation((i - 2.5) * 1.32, (j - 1.5) * 1.38, 0.3))); halos.push(p.x, p.y, p.z);
    }
    const im = new THREE.InstancedMesh(torres ? new THREE.CircleGeometry(0.52, 10) : new THREE.BoxGeometry(1.5, 0.42, 0.3), this.lampada, lampadas.length); lampadas.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3)); this.clarao.size = torres ? 34 : 8; this.pontos = new THREE.Points(g, this.clarao); this.pontos.renderOrder = 4; this.grupo.add(im, this.pontos); if (aco.length) this.grupo.add(new THREE.Mesh(mergeGeometries(aco), new THREE.MeshLambertMaterial({ color: '#aeb5bd' })));
  }
  acender(f: number): void { this.lampada.color.setRGB(0.55 + f * 0.45, 0.58 + f * 0.42, 0.62 + f * 0.38); this.clarao.opacity = f; this.pontos.visible = f > 0; }
}
export const TORRES = [-1, 1].flatMap((x) => [-1, 1].map((z) => new THREE.Vector3(x * (NUCLEO.x + 36), 40, z * (NUCLEO.z + 36))));
export const ALTURA_DO_TETO = TETO.y - 1.2;
