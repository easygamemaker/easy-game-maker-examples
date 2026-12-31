/** Os três estádios: arquibancada, cobertura, painel de LED, bancos, túnel, telões, refletores e a luz. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAMPO, criarSorte } from '../jogo/campo.ts';
import { blocos, doLadoDaTv, entre, largura, lugar, varrer, type Bloco } from './caminho.ts';
import { Painel, R_PAINEL } from './painel.ts';
import type { NomeEstadio } from '../jogo/sede.ts';
import { ABERTO, type Clima } from './clima.ts';
import { ALTURA_DO_TETO, bancos, pintar, Refletores, Telao, texturaDaFaixa, texturaDosCamarotes, TORRES, tunel } from './pecas.ts';
import { ligarSol, SOL, TETO } from './sol.ts';
import { Torcida, type Fila } from './torcida.ts';

type Perfil = [number, number][];
interface Anel { r: number; y: number; n: number; fundo: number; sobe: number }
const BAIXO: Anel = { r: 17.4, y: 1.15, n: 22, fundo: 0.82, sobe: 0.42 }, ALTO: Anel = { r: 32.6, y: 14.3, n: 15, fundo: 0.8, sobe: 0.58 };
interface Planta { baixo: Anel; alto: Anel | null; teto: boolean; horizonte: 'cidade' | 'serra'; cheio: number; telao: readonly [number, number] }
/** `telao`: distância do centro e altura. Nos estádios abertos ele fica em postes, atrás do gol. */
const PLANTAS: Readonly<Record<NomeEstadio, Planta>> = {
  arena: { baixo: BAIXO, alto: ALTO, teto: true, horizonte: 'cidade', cheio: 0.95, telao: [59.5, 21.6] },
  monumental: { baixo: BAIXO, alto: { ...ALTO, n: 21 }, teto: false, horizonte: 'serra', cheio: 0.93, telao: [98, 32] },
  vila: { baixo: { ...BAIXO, n: 15 }, alto: null, teto: false, horizonte: 'serra', cheio: 0.88, telao: [81, 14] },
};
const filas = (a: Anel): Fila[] => Array.from({ length: a.n }, (_, i) => ({ r: a.r + (i + 0.62) * a.fundo, y: a.y + i * a.sobe }));
const degraus = (a: Anel): Perfil => Array.from({ length: a.n }, (_, i): Perfil => [[a.r + i * a.fundo, a.y + i * a.sobe], [a.r + (i + 1) * a.fundo, a.y + i * a.sobe]]).flat();
/** Escada entre dois blocos: o mesmo perfil, estreito e um dedo acima. */
function escada(b: Bloco, a: Anel): THREE.BufferGeometry {
  const p = b.a, l = 0.55, d = { cx: p.nz * l, cz: -p.nx * l }, lado = (s: number): Bloco['a'] => ({ cx: p.cx + d.cx * s, cz: p.cz + d.cz * s, nx: p.nx, nz: p.nz }); return varrer([{ a: lado(-1), b: lado(1), curva: false }], degraus(a).map(([r, y]) => [r - 0.05, y + 0.07]));
}
function seguranca(): THREE.BufferGeometry {
  const l: [THREE.BufferGeometry, string, number][] = [[new THREE.BoxGeometry(0.34, 0.86, 0.2), '#14161a', 0.43], [new THREE.CapsuleGeometry(0.21, 0.36, 3, 10), '#c6ee1a', 1.2], [new THREE.CylinderGeometry(0.215, 0.215, 0.05, 10), '#e9eef0', 1.12], [new THREE.SphereGeometry(0.115, 10, 8), '#8a5a40', 1.66], [new THREE.SphereGeometry(0.122, 10, 6, 0, 7, 0, 1.4), '#15120f', 1.68]];
  return mergeGeometries(l.map(([g, cor, y]) => pintar(g.translate(0, y, 0), cor)));
}

/** Lados do estádio: o da câmera de TV só aparece nas câmeras de dentro do campo. */
type Por = (g: THREE.BufferGeometry, m: THREE.Material, onde: THREE.Group) => void;
export class Estadio {
  readonly grupo = new THREE.Group(); readonly sol = new THREE.DirectionalLight('#ffe6b8', 4.2); readonly painel = new Painel(); telao: Telao | null = null;
  private readonly ceu = new THREE.HemisphereLight(); private readonly longe = new THREE.Group(); private readonly perto = new THREE.Group(); private readonly torcida: Torcida; private refletores: Refletores | null = null;
  private readonly assentos = mat('#661020'); private readonly concreto = mat('#7d838f'); private readonly claro = mat('#8f949c'); private readonly escuro = mat('#1c1f26'); private readonly aco = mat('#e3e6ea');
  private readonly camarotes = new THREE.MeshBasicMaterial({ map: texturaDosCamarotes(), side: THREE.DoubleSide }); private readonly fixos: ReadonlySet<THREE.Material>;
  private planta = PLANTAS.arena; private nome: NomeEstadio | null = null; private de: THREE.Vector3 = SOL; private plateia = 1; private cor = '#661020'; private soltos: THREE.Texture[] = [];
  constructor(private readonly simples: boolean, private readonly sombra: boolean, folha: THREE.Texture) {
    this.torcida = new Torcida(folha); this.fixos = new Set([this.assentos, this.concreto, this.claro, this.escuro, this.aco, this.camarotes, this.torcida.mat, this.painel.material]); ligarSol();
    this.grupo.add(this.ceu, this.sol, this.sol.target, this.longe, this.perto);
    this.sol.castShadow = sombra; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -0.0005; this.sol.shadow.normalBias = 0.03;
    const terra = new THREE.Mesh(new THREE.PlaneGeometry(620, 620).rotateX(-Math.PI / 2), mat('#3f4a40')); terra.position.y = -0.06; this.grupo.add(terra); this.bandeirinhas(sombra);
  }
  get horizonte(): string { return this.planta.horizonte; }
  /** Levanta o estádio pedido no lugar do anterior. Não faz nada se ele já está de pé. */
  erguer(nome: NomeEstadio): void {
    if (nome === this.nome) return; this.nome = nome; this.planta = PLANTAS[nome]; this.derrubar();
    const { baixo, alto, teto, cheio } = this.planta, todos = blocos(), r = criarSorte(5), por: Por = (g, m, onde) => { onde.add(new THREE.Mesh(g, m)); }; let andou = 0;
    for (const [i, b] of todos.entries()) {
      const onde = this.lado(b), visita = i === 7 || i === 8, enche = this.simples ? 0.16 : cheio, luz = varrer([b], [[R_PAINEL, 0.05], [R_PAINEL, 1]]), uv = luz.getAttribute('uv');
      // O painel começa a contar no mesmo ponto nos dois lados, para o anúncio não quebrar na emenda.
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) + andou); andou += largura(b, R_PAINEL); por(luz, this.painel.material, onde); por(varrer([b], [[R_PAINEL + 0.01, 1], [R_PAINEL + 0.16, 1], [R_PAINEL + 0.5, 0]]), this.escuro, onde);
      por(varrer([b], degraus(baixo)), this.assentos, onde); por(alto ? mergeGeometries([escada(b, baixo), escada(b, alto)]) : escada(b, baixo), this.claro, onde); por(varrer([b], [[16.6, 0], [16.6, 1.25], [16.95, 1.25], [16.95, baixo.y], [baixo.r, baixo.y]]), this.concreto, onde);
      onde.add(this.torcida.encher(b, filas(baixo), enche, visita, r)); if (alto && !this.simples) onde.add(this.torcida.encher(b, filas(alto), enche - 0.05, visita, r)); this.fundos(b, onde, por);
    }
    if (teto && !this.simples) this.cobrir(todos); this.guardar(todos);
    const bordas = todos.filter((b) => !b.curva).flatMap((b) => [0.25, 0.75].map((f) => { const [x, z] = lugar(entre(b, f), TETO.abre - 0.2); return new THREE.Vector3(x, ALTURA_DO_TETO, z); }));
    this.refletores = new Refletores(teto ? bordas : TORRES, !teto); this.longe.add(this.refletores.grupo); this.telao = new Telao(this.planta.telao[0], this.planta.telao[1], !teto); this.longe.add(this.telao.grupo); this.focar(0, 0, 40);
  }
  private lado(b: Bloco): THREE.Group { return doLadoDaTv(b) ? this.perto : this.longe; }
  /** Paredes, camarotes e o que sustenta cada anel. */
  private fundos(b: Bloco, onde: THREE.Group, por: Por): void {
    const { baixo, alto, teto } = this.planta, fimB = baixo.r + baixo.n * baixo.fundo, topoB = baixo.y + baixo.n * baixo.sobe; if (!alto) { por(varrer([b], [[fimB, topoB - 0.5], [fimB, topoB + 0.9], [fimB + 0.25, topoB + 0.9], [fimB + 0.25, 0]]), this.concreto, onde); return; }
    const fimA = alto.r + alto.n * alto.fundo, topoA = alto.y + alto.n * alto.sobe; por(varrer([b], [[fimB, topoB - 0.4], [fimB, 12.7], [31.9, 12.7]]), this.escuro, onde); por(varrer([b], [[31.9, 12.7], [31.9, 14.95], [32.15, 14.95], [32.15, alto.y], [alto.r, alto.y]]), this.claro, onde); por(varrer([b], [[fimA, topoA - 0.6], [fimA, teto ? TETO.y + 0.2 : topoA + 1.1], [fimA + 0.3, teto ? TETO.y + 0.2 : topoA + 1.1], [fimA + 0.3, 0]]), teto ? this.escuro : this.concreto, onde);
    const janela = varrer([b], [[fimB - 0.05, topoB + 0.12], [fimB - 0.05, 12.62]]), uv = janela.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) / 7); por(janela, this.camarotes, onde);
  }
  private derrubar(): void {
    for (const g of [this.longe, this.perto]) { g.traverse((o) => { if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return; o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); const m = o.material as THREE.Material; if (!this.fixos.has(m)) m.dispose(); }); g.clear(); }
    this.torcida.esvaziar(); this.telao?.soltar(); for (const t of this.soltos) t.dispose(); this.soltos = [];
  }
  /** Luz do dia, da noite ou da chuva, com o brilho de cada peça. */
  iluminar(c: Clima): void {
    this.de = c.de === SOL && !this.planta.teto ? ABERTO : c.de; this.ceu.color.set(c.alto); this.ceu.groundColor.set(c.chao); this.ceu.intensity = c.ambiente + (this.simples ? 0.25 : 0); this.sol.color.set(c.luz); this.sol.intensity = c.forca; this.plateia = c.plateia; this.torcida.u.uLuz.value = c.plateia;
    for (const [m, cor] of [[this.concreto, '#7d838f'], [this.claro, '#8f949c'], [this.aco, '#e3e6ea']] as const) m.color.set(cor).multiplyScalar(c.plateia); this.camarotes.color.setScalar(c.janelas); this.refletores?.acender(c.refletor); this.pintarAssentos(); this.focar(0, 0, this.sol.shadow.camera.right || 40);
  }
  private pintarAssentos(): void { this.assentos.color.set(this.cor).multiplyScalar(0.09 * this.plateia); }
  private cobrir(l: Bloco[]): void {
    const telha = this.claro, aco = this.aco;
    const fim = TETO.abre + TETO.vidro, vidro = new THREE.MeshBasicMaterial({ color: '#dfeaf2', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    for (const tv of [false, true]) {
      const parte = l.filter((b) => doLadoDaTv(b) === tv), onde = tv ? this.perto : this.longe, vigas: THREE.Matrix4[] = [], q = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1);
      onde.add(new THREE.Mesh(varrer(parte, [[fim, TETO.y], [46, TETO.y + 1.2]]), telha), new THREE.Mesh(varrer(parte, [[TETO.abre, TETO.y], [fim, TETO.y]]), vidro), new THREE.Mesh(varrer(parte, [[TETO.abre, TETO.y - 1], [TETO.abre, TETO.y + 0.5], [TETO.abre + 0.9, TETO.y + 0.5], [TETO.abre + 0.9, TETO.y - 1], [TETO.abre, TETO.y - 1]]), aco));
      for (const b of parte) for (const f of [0, 0.5]) { const p = entre(b, f), [x, z] = lugar(p, (TETO.abre + 45) / 2); vigas.push(new THREE.Matrix4().compose(new THREE.Vector3(x, TETO.y - 0.5, z), q.setFromAxisAngle(CIMA, Math.atan2(-p.nz, p.nx)), um)); }
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(45 - TETO.abre, 0.9, 0.35), aco, vigas.length); vigas.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); onde.add(im);
    }
  }
  /** Seguranças de colete entre o painel e a torcida, de frente para ela. */
  private guardar(l: Bloco[]): void {
    const g = seguranca(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), q = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1), r = criarSorte(9);
    for (const tv of [false, true]) { const m = l.filter((b) => doLadoDaTv(b) === tv && (tv || b.curva || Math.abs(lugar(entre(b, 0.5), 0)[0]) > 17 || entre(b, 0.5).nx !== 0)).map((b) => { const p = entre(b, 0.2 + r() * 0.6), [x, z] = lugar(p, 14.2 + r()); return new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(CIMA, Math.atan2(p.nx, p.nz) + (r() - 0.5)), um); }); const im = new THREE.InstancedMesh(g, mat, m.length); m.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); im.castShadow = this.sombra; (tv ? this.perto : this.longe).add(im); }
  }
  private bandeirinhas(sombra: boolean): void {
    const haste = new THREE.CylinderGeometry(0.018, 0.018, 1.5, 6).translate(0, 0.75, 0), pano = new THREE.PlaneGeometry(0.42, 0.3).translate(0.22, 1.33, 0), branco = new THREE.MeshLambertMaterial({ color: '#f2f2ec' }), cor = new THREE.MeshLambertMaterial({ color: '#ffd23f', side: THREE.DoubleSide });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.Group(); g.add(new THREE.Mesh(haste, branco), new THREE.Mesh(pano, cor)); g.position.set(x * CAMPO.meioX, 0, z * CAMPO.meioZ); g.rotation.y = x * 0.6; g.children.forEach((o) => { o.castShadow = sombra; }); this.grupo.add(g); }
  }
  /** Veste torcida, cadeiras, bancos, túnel e faixas com as cores dos dois times. */
  torcer(casa: Cores, fora: Cores): void {
    this.torcida.vestir([casa.camisa, casa.detalhe], [fora.camisa, fora.detalhe]); this.cor = casa.camisa; this.pintarAssentos(); const velho = this.longe.getObjectByName('clubes'); if (velho) { velho.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); velho.removeFromParent(); } for (const t of this.soltos) t.dispose(); this.soltos = [];
    const g = new THREE.Group(); g.name = 'clubes'; g.add(bancos([casa.camisa, fora.camisa]), tunel(casa.camisa)); const { alto, baixo } = this.planta, r = alto ? 31.85 : baixo.r + baixo.n * baixo.fundo - 0.06, y = alto ? 13.85 : baixo.y + baixo.n * baixo.sobe + 0.3;
    if (!this.simples) for (const [i, c] of [[0, casa], [2, casa], [4, casa], [6, casa], [8, fora], [9, casa], [18, casa], [21, casa]] as const) { const b = blocos()[i]; if (!b || b.curva) continue; const p = entre(b, 0.5), [x, z] = lugar(p, r), t = texturaDaFaixa(c.nome, c.camisa, c.detalhe), f = new THREE.Mesh(new THREE.PlaneGeometry(10, alto ? 1.35 : 0.95), new THREE.MeshLambertMaterial({ map: t, color: new THREE.Color().setScalar(this.plateia) })); this.soltos.push(t); f.position.set(x, y, z); f.rotation.y = Math.atan2(-p.nx, -p.nz); g.add(f); }
    this.longe.add(g);
  }
  dentro(sim: boolean): void { this.perto.visible = sim; }
  festa(f: number): void { const u = this.torcida.u.uFesta; u.value = Math.max(u.value, f); }
  /** Concentra a sombra em volta da jogada. */
  focar(x: number, z: number, raio: number): void {
    const passo = (2 * raio) / 2048, fx = Math.round(x / passo / 8) * passo * 8, fz = Math.round(z / passo / 8) * passo * 8; this.sol.target.position.set(fx, 0, fz); this.sol.position.set(fx + this.de.x, this.de.y, fz + this.de.z); const c = this.sol.shadow.camera;
    if (c.right !== raio) { Object.assign(c, { left: -raio, right: raio, top: raio * 0.8, bottom: -raio * 0.8, near: 1, far: 130 }); c.updateProjectionMatrix(); }
  }
  passar(dt: number): void { const { uTempo, uFesta } = this.torcida.u; uTempo.value += dt; uFesta.value *= Math.exp(-dt * 0.45); this.painel.passar(dt); }
}
const CIMA = new THREE.Vector3(0, 1, 0);
export interface Cores { nome: string; camisa: string; detalhe: string }
function mat(color: string): THREE.MeshLambertMaterial { return new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }); }
