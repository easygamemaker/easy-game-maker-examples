/** A quadra: piso pintado, tabelas, redes e alambrado. Medidas em jogo/quadra.ts. */
import * as THREE from 'three';
import { RAIO_DA_CORDA, Rede, type Esfera } from './rede.ts';
import { ARO_R, ARO_X, ARO_Y, BOLA_R, LADO, MEIO, RAIO_3, TABELA, TABELA_X, type Lado } from '../jogo/quadra.ts';

export interface CoresDaQuadra { dentro: string; garrafao: string; fora: string; linha: string }
const PISO_X = 28, PISO_Z = 17.5, PX = 146;

/** Desenha as linhas vistas de cima. O desgaste da tinta vem da foto do piso. */
export function pintura(c: CoresDaQuadra, escala = 1): THREE.CanvasTexture {
  const tela = document.createElement('canvas'), k = PX * escala;
  tela.width = Math.round(PISO_X * k); tela.height = Math.round(PISO_Z * k);
  const g = tela.getContext('2d')!;
  g.fillStyle = c.fora; g.fillRect(0, 0, tela.width, tela.height);
  g.translate(tela.width / 2, tela.height / 2); g.scale(k, k);
  g.fillStyle = c.dentro; g.fillRect(-MEIO, -LADO, MEIO * 2, LADO * 2);
  g.strokeStyle = c.linha; g.lineWidth = 0.06; g.lineJoin = 'round';
  const arco = (x: number, z: number, r: number, a = 0, b = Math.PI * 2): void => { g.beginPath(); g.arc(x, z, r, a, b); g.stroke(); };
  g.fillStyle = c.garrafao; g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.fill();
  for (const l of [1, -1]) {
    const lance = l * (ARO_X - 4.1), fundo = l * MEIO;
    g.fillStyle = c.garrafao; g.fillRect(Math.min(lance, fundo), -1.9, Math.abs(fundo - lance), 3.8);
    g.strokeRect(Math.min(lance, fundo), -1.9, Math.abs(fundo - lance), 3.8);
    arco(lance, 0, 1.6);
    const m = Math.asin(Math.min(1, (LADO - 0.55) / RAIO_3)), meio = l > 0 ? Math.PI : 0;
    arco(ARO_X * l, 0, RAIO_3, meio - m, meio + m);
    for (const z of [-1, 1]) { g.beginPath(); g.moveTo(ARO_X * l - l * Math.cos(m) * RAIO_3, z * (LADO - 0.55)); g.lineTo(fundo, z * (LADO - 0.55)); g.stroke(); }
    arco(ARO_X * l, 0, 1.1, meio - Math.PI / 2, meio + Math.PI / 2);
  }
  arco(0, 0, 1.6); g.beginPath(); g.moveTo(0, -LADO); g.lineTo(0, LADO); g.stroke();
  g.strokeRect(-MEIO, -LADO, MEIO * 2, LADO * 2);
  const t = new THREE.CanvasTexture(tela); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function criarPiso(material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(PISO_X, PISO_Z).rotateX(-Math.PI / 2), material);
  m.position.y = 0.004; m.receiveShadow = true;
  return m;
}

/** Distância do suporte, na tabela, ao centro do aro. */
const BRACO = TABELA_X - ARO_X;

export class Tabela {
  readonly grupo = new THREE.Group();
  private readonly some: THREE.MeshStandardMaterial[] = [];
  private readonly rede = new Rede();
  private readonly fios: THREE.InstancedMesh;
  private readonly aro: THREE.Group;
  private readonly bola: Esfera = { x: 0, y: 9, z: 0, r: BOLA_R };
  /** Giro do aro para baixo, em radianos, e a velocidade dele. */
  private inclina = 0; private vel = 0; private carga = 0; private opaco = 1;

  constructor(readonly lado: Lado, nitido: boolean) {
    const mat = (cor: string, r: number, metal = 0): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color: cor, roughness: r, metalness: metal }); this.some.push(m); return m; };
    const aco = mat('#2d5a60', 0.55, 0.35), branco = mat('#e9e4d8', 0.5), tinta = mat('#c8442c', 0.5), ferro = new THREE.MeshStandardMaterial({ color: '#d4511f', roughness: 0.45, metalness: 0.4 });
    const por = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, pai: THREE.Object3D = this.grupo): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pai.add(o); return o; };
    const alto = (TABELA.y0 + TABELA.y1) / 2, poste = MEIO + 1.05;
    por(new THREE.CylinderGeometry(0.085, 0.1, 3.5, 20), aco, poste, 1.75, 0);
    por(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 20), aco, poste, 0.06, 0);
    // Braço curvo do poste até a tabela, com duas mãos-francesas.
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(poste, 3.45, 0), new THREE.Vector3(poste - 0.12, 3.75, 0), new THREE.Vector3(poste - 0.6, 3.9, 0), new THREE.Vector3(TABELA_X + 0.06, 3.72, 0)]);
    por(new THREE.TubeGeometry(curva, 24, 0.07, 12), aco, 0, 0, 0);
    for (const z of [-0.5, 0.5]) { const g = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(poste - 0.02, 2.9, 0), new THREE.Vector3(TABELA_X + 0.05, 3.1, z)), 1, 0.028, 8); por(g, aco, 0, 0, 0); }
    por(new THREE.BoxGeometry(0.05, TABELA.y1 - TABELA.y0, TABELA.z * 2), branco, TABELA_X + 0.026, alto, 0);
    const faixa = (y: number, z: number, h: number, w: number): void => void por(new THREE.BoxGeometry(0.006, h, w), tinta, TABELA_X - 0.002, y, z);
    for (const s of [-1, 1]) { faixa(alto, s * (TABELA.z - 0.035), TABELA.y1 - TABELA.y0, 0.07); faixa(alto + s * ((TABELA.y1 - TABELA.y0) / 2 - 0.035), 0, 0.07, TABELA.z * 2); faixa(ARO_Y + 0.35, s * 0.3, 0.45, 0.05); faixa(ARO_Y + 0.35 + s * 0.2, 0, 0.05, 0.6); }
    this.aro = new THREE.Group(); this.aro.position.set(TABELA_X, ARO_Y, 0); this.grupo.add(this.aro);
    por(new THREE.TorusGeometry(ARO_R, 0.011, 10, 40).rotateX(Math.PI / 2), ferro, ARO_X - TABELA_X, 0, 0, this.aro);
    por(new THREE.BoxGeometry(0.15, 0.03, 0.14), ferro, -0.075, -0.01, 0, this.aro); por(new THREE.BoxGeometry(0.02, 0.16, 0.16), ferro, -0.01, -0.03, 0, this.aro);
    this.fios = new THREE.InstancedMesh(new THREE.CylinderGeometry(RAIO_DA_CORDA, RAIO_DA_CORDA, 1, 5, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.92, color: '#f4efe2' }), this.rede.cordas.length);
    this.fios.position.set(ARO_X, ARO_Y, 0); this.fios.castShadow = nitido; this.fios.frustumCulled = false; this.grupo.add(this.fios); this.desenharRede();
    if (lado < 0) this.grupo.rotation.y = Math.PI;
  }

  /** Pancada da enterrada no aro. */
  cravar(): void { this.vel += 3.4; }
  bateu(forca: number): void { this.vel += Math.min(1.1, forca * 0.16); }
  /** Quanto a ponta do aro desceu, em metros. */
  desceu(): number { return Math.sin(this.inclina) * (BRACO + ARO_R); }

  private desenharRede(): void {
    const n = this.rede.nos;
    this.rede.cordas.forEach(([a, b], i) => {
      de.fromArray(n, a * 3); ate.fromArray(n, b * 3); meio.copy(de).add(ate).multiplyScalar(0.5); ate.sub(de);
      const l = ate.length() || 1e-6;
      m4.compose(meio, giro.setFromUnitVectors(CIMA, ate.divideScalar(l)), escala.set(1, l * 1.06, 1)); this.fios.setMatrixAt(i, m4);
    });
    this.fios.instanceMatrix.needsUpdate = true;
  }

  /** `tapa`: a tabela está entre a câmera e o jogador. */
  passar(dt: number, tapa: boolean, bola: Readonly<{ x: number; y: number; z: number }>, corpos: readonly Esfera[] = [], peso = 0): void {
    // Aro de mola: cede com o peso de quem se pendura e treme ao soltar.
    this.carga += (peso - this.carga) * Math.min(1, dt * 22);
    for (let i = 0; i < 4; i++) { const h = Math.min(dt, 0.05) / 4; this.vel += ((this.carga * 0.17 - this.inclina) * 1000 - this.vel * 7) * h; this.inclina = Math.min(0.3, this.inclina + this.vel * h); }
    this.aro.rotation.z = this.inclina;
    // O poste acompanha de leve.
    const t = this.inclina * 0.05; this.grupo.position.set((MEIO + 1.05) * (1 - Math.cos(t)) * this.lado, -(MEIO + 1.05) * Math.sin(t), 0); this.grupo.rotation.z = t;
    const l = this.lado; this.bola.x = bola.x * l - ARO_X; this.bola.y = bola.y - ARO_Y; this.bola.z = bola.z * l;
    if (this.rede.passar(Math.min(dt, 0.05), this.bola, corpos.map((c) => ({ x: c.x * l - ARO_X, y: c.y - ARO_Y, z: c.z * l, r: c.r })), this.inclina, BRACO)) this.desenharRede();
    const alvo = tapa ? 0.06 : 1;
    if (Math.abs(alvo - this.opaco) > 0.004) { this.opaco += (alvo - this.opaco) * Math.min(1, dt * 9); if (Math.abs(alvo - this.opaco) < 0.02) this.opaco = alvo; for (const m of this.some) { const claro = this.opaco < 1; if (m.transparent !== claro) { m.transparent = claro; m.needsUpdate = true; } m.opacity = this.opaco; m.depthWrite = this.opaco > 0.9; } }
  }
}
const CIMA = new THREE.Vector3(0, 1, 0), de = new THREE.Vector3(), ate = new THREE.Vector3(), meio = new THREE.Vector3(), escala = new THREE.Vector3(), giro = new THREE.Quaternion(), m4 = new THREE.Matrix4();

/** Tela de arame com postes, em volta de três lados. */
export function criarGrade(nitidez: number, cor = '#3d6c6c', fundo = true): THREE.Group {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; g.strokeStyle = '#aeb4b2'; g.lineWidth = 7;
  for (const d of [-128, 0, 128]) { g.beginPath(); g.moveTo(d, 0); g.lineTo(d + 128, 128); g.moveTo(d + 128, 0); g.lineTo(d, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = nitidez;
  const grupo = new THREE.Group(), cano = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, metalness: 0.4 });
  const ALTO = 3.4, X = MEIO + 2.35, Z = LADO + 1.9;
  const pano = (l: number, x: number, z: number, giro: number): void => {
    const geo = new THREE.PlaneGeometry(l, ALTO), uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l * 9, uv.getY(i) * ALTO * 9);
    // De longe o arame some aos poucos em vez de cintilar.
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(x, ALTO / 2, z); m.rotation.y = giro; grupo.add(m);
  };
  const barra = (r: number, a: [number, number, number], b: [number, number, number]): void => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 8), cano); m.castShadow = true; grupo.add(m); };
  if (fundo) pano(X * 2, 0, -Z, 0);
  for (const s of [-1, 1]) { pano(Z * 2, s * X, 0, Math.PI / 2); for (const z of [-Z, -Z / 2, 0, Z / 2, Z]) barra(0.035, [s * X, 0, z], [s * X, ALTO, z]); for (const y of [0.08, ALTO]) barra(0.025, [s * X, y, -Z], [s * X, y, Z]); }
  if (!fundo) return grupo;
  for (let i = 1; i < 10; i++) barra(0.035, [-X + (X * 2 * i) / 10, 0, -Z], [-X + (X * 2 * i) / 10, ALTO, -Z]);
  for (const y of [0.08, ALTO]) barra(0.025, [-X, y, -Z], [X, y, -Z]);
  return grupo;
}

export function criarBola(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!, n = c.width * c.height, im = g.createImageData(1024, 512);
  for (let i = 0; i < n; i++) { const x = i % 1024, y = (i / 1024) | 0, p = Math.sin(x * 0.8 + ((y >> 2) & 1) * 1.5) * Math.sin(y * 0.8), k = 0.92 + p * 0.09 + (Math.random() - 0.5) * 0.05; im.data.set([204 * k, 98 * k, 36 * k, 255], i * 4); }
  g.putImageData(im, 0, 0); g.strokeStyle = '#1b1411'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(0, 256); g.lineTo(1024, 256); for (const x of [0, 512, 1024]) { g.moveTo(x, 0); g.lineTo(x, 512); }
  for (const x of [256, 768]) { g.moveTo(x - 130, 256); g.bezierCurveTo(x - 120, 70, x + 120, 70, x + 130, 256); g.bezierCurveTo(x + 120, 442, x - 120, 442, x - 130, 256); }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, bumpMap: t, bumpScale: 0.6 }));
  m.castShadow = true;
  return m;
}
