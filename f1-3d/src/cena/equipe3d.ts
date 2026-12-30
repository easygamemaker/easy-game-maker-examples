/** As seis equipes de box: 16 mecânicos cada, com pistolas, macacos, mangueira, placa e rodas nas mãos. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import type { Parada } from '../regras/box.ts';
import { andar, angulo, limitar, misturar, suave } from '../regras/comum.ts';
import { POSTOS as RODAS_E_TANQUE, POSTOS_DA_ASA, bico, descansar, desvioDoMacaco, disco, fila, macaco, pistola, recuo, regua, rodaNova, rodaVelha, trabalhar, type Ordem, type Situacao, type V3 } from '../regras/coreografia.ts';
import { EQUIPES } from '../regras/equipes.ts';
import type { Composto } from '../regras/pneus.ts';
import type { Rodas } from './carro3d.ts';
import { Corpo } from './corpo.ts';
import { barra, caixa, juntar } from './malha.ts';
import { Tropa, repouso } from './tropa.ts';

const POSTOS = [...RODAS_E_TANQUE, ...POSTOS_DA_ASA];
const POR_EQUIPE = POSTOS.length, GOMOS = 14, /** Segundos que a equipe fica parada até o carro ir embora. */ ESPERA_SAIR = 1.7;
export interface Vaga { readonly x: number; readonly y: number; readonly z: number; readonly rumo: number; /** Lado da garagem: 1 é a esquerda. */ readonly garagem: 1 | -1 }
/** O carro que a equipe atende: onde parou e com que pneus chegou. */
export interface Atendido { readonly x: number; readonly z: number; readonly rumo: number; readonly velho: Composto; readonly novo: Composto | null; /** Vai trocar o bico. */ readonly asa: boolean }
interface Time { p: number; t: number; dorme: number; livre: number; u: number; troca: boolean; encaixe: number; recua: number; afasta: number; asa: number | null; parou: boolean; dx: number; dz: number; dr: number; velho: Composto; novo: Composto | null; andou: boolean; readonly base: THREE.Matrix4; readonly corpos: Corpo[] }
export class Mecanicos {
  private readonly vista = new THREE.Frustum(); private readonly lente = new THREE.Matrix4(); private readonly roda = new THREE.Sphere(new THREE.Vector3(), 9); private vistas = 0;
  private readonly tropa: Tropa; private readonly times: Time[]; private readonly ferro: Record<'pistola' | 'macaco' | 'alavanca' | 'cabo' | 'disco' | 'bico' | 'gomo', THREE.InstancedMesh>; private readonly o = new THREE.Object3D(); private readonly m = new THREE.Matrix4(); private readonly l = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly um = new THREE.Vector3(1, 1, 1); private readonly cor = new THREE.Color(); private readonly quem: { linha: number; time: number; x: number; z: number }[] = []; private visto = false;
  constructor(cena: THREE.Object3D, private readonly vagas: readonly Vaga[], sombra: boolean, private readonly leve: boolean) {
    const n = vagas.length, metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }), im = (g: THREE.BufferGeometry, quantos: number, m: THREE.Material = metal): THREE.InstancedMesh => { const x = new THREE.InstancedMesh(g, m, quantos); x.frustumCulled = false; x.castShadow = sombra; for (let i = 0; i < quantos; i++) x.setMatrixAt(i, this.l.makeScale(0, 0, 0)); cena.add(x); return x; };
    this.tropa = new Tropa(cena, n * POR_EQUIPE, sombra, leve);
    // Ferramentas apontam para +z a partir da ponta.
    this.ferro = {
      pistola: im(juntar([barra([0, 0, 0], [0, 0, 0.09], 0.045, '#c9ccd0'), barra([0, 0, 0.09], [0, 0, 0.3], 0.062, '#20242b'), barra([0, 0, 0.3], [0, 0, 0.4], 0.05, '#d8442e'), barra([0, 0, 0.31], [0, -0.17, 0.36], 0.024, '#15171b'), barra([0, 0.03, 0.15], [0, 0.1, 0.2], 0.018, '#8f949b'), barra([0, -0.17, 0.36], [0, -0.42, 0.6], 0.012, '#2b2f36')]), n * 4),
      macaco: im(juntar([barra([-0.3, 0, 0], [0.3, 0, 0], 0.035, '#b9bdc3'), barra([-0.33, 0, 0], [-0.27, 0, 0], 0.095, '#17191d'), barra([0.27, 0, 0], [0.33, 0, 0], 0.095, '#17191d'), barra([-0.2, 0, 0], [-0.12, 0.05, -0.5], 0.022, '#d23a2a'), barra([0.2, 0, 0], [0.12, 0.05, -0.5], 0.022, '#d23a2a'), caixa(0.34, 0.03, 0.12, 0, 0.07, -0.52, '#25282e')]), n * 2),
      alavanca: im(juntar([barra([-0.1, 0, 0], [-0.03, 0, 0.9], 0.018, '#d23a2a'), barra([0.1, 0, 0], [0.03, 0, 0.9], 0.018, '#d23a2a'), barra([0, 0, 0.88], [0, 0, 1.02], 0.02, '#d23a2a'), barra([-0.26, 0, 1.02], [0.26, 0, 1.02], 0.018, '#17191d')]), n * 2),
      cabo: im(new THREE.CylinderGeometry(0.016, 0.016, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), n, new THREE.MeshStandardMaterial({ color: '#d5d8dc', roughness: 0.35, metalness: 0.6 })),
      disco: im(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 28).rotateX(Math.PI / 2), n, new THREE.MeshBasicMaterial()),
      bico: im(juntar([barra([0, 0, 0], [0, 0, 0.12], 0.07, '#c9ccd0'), barra([0, 0, 0.12], [0, 0, 0.42], 0.05, '#23272e'), barra([-0.13, 0.02, 0.2], [0.13, 0.02, 0.2], 0.016, '#d8a21f'), barra([-0.13, 0.02, 0.36], [0.13, 0.02, 0.36], 0.016, '#d8a21f')]), n),
      gomo: im(new THREE.CylinderGeometry(0.045, 0.045, 1, 8).rotateX(Math.PI / 2), n * GOMOS, new THREE.MeshStandardMaterial({ color: '#24272d', roughness: 0.75 })),
    };
    this.ferro.disco.castShadow = false; for (let k = 0; k < n; k++) this.ferro.disco.setColorAt(k, this.cor.set('#ff2418'));
    this.times = vagas.map(() => ({ p: 0, t: 0, dorme: 0, livre: 0, u: 0, troca: false, encaixe: 0, recua: 0.35, afasta: 0, asa: null, parou: false, dx: 0, dz: 0, dr: 0, velho: 'medio', novo: null, andou: true, base: new THREE.Matrix4(), corpos: POSTOS.map(() => new Corpo(repouso())) }));
  }
  private por(qual: keyof Mecanicos['ferro'], i: number, base: THREE.Matrix4, de: V3, para: V3 | null, esticar = 1, gira = 0): void {
    this.a.set(...de); if (para) { this.o.position.copy(this.a); this.o.up.set(0, 1, 0); this.o.lookAt(this.b.set(...para)); if (gira) this.o.rotateZ(gira); this.q.copy(this.o.quaternion); } else this.q.identity();
    this.l.compose(this.a, this.q, this.um.set(1, 1, esticar)); this.ferro[qual].setMatrixAt(i, this.m.multiplyMatrices(base, this.l)); this.um.set(1, 1, 1);
  }
  private situacao(t: Time, garagem: 1 | -1): Situacao { return { u: t.u, garagem, troca: t.troca, encaixe: t.encaixe, livre: t.livre > 0, parou: t.parou, recua: t.recua, afasta: t.afasta, t: t.t, ...(t.asa === null ? {} : { asa: t.asa }) }; }
  /** Entre a fila e o posto: corre até lá e só então se abaixa; quem leva roda corre com ela erguida. */
  private ordem(i: number, k: number, t: Time): Ordem {
    const g = this.vagas[k]!.garagem, f = fila(i, g); if (t.p <= 0 || (t.asa === null && POSTOS[i]!.papel === 'asa')) return descansar(f.x, f.z, f.rumo, 0);
    const o = trabalhar(POSTOS[i]!, this.situacao(t, g)); if (t.p >= 1) return o;
    const q = suave(0, 0.92, t.p), w = suave(0.62, 1, t.p), x = misturar(f.x, o.quadril[0], q), z = misturar(f.z, o.quadril[2], q), dx = (o.quadril[0] - f.x) * (t.livre ? -1 : 1), dz = (o.quadril[2] - f.z) * (t.livre ? -1 : 1), corre = Math.sin(Math.PI * limitar(t.p, 0, 1)) > 0.25 ? 1 : 0;
    const e = descansar(x, z, angulo(corre ? Math.atan2(dx, dz) : t.p < 0.5 ? f.rumo : o.rumo), corre ? Math.sin(t.t * 10 + i) * 0.2 : 0), mx = x - o.quadril[0], mz = z - o.quadril[2], mix = (a: V3, b: V3, y: number): V3 => [misturar(a[0], b[0] + mx, y), misturar(a[1], b[1], y), misturar(a[2], b[2] + mz, y)], carrega = this.carrega(i, t) ? 1 : w;
    return { quadril: [x, misturar(e.quadril[1], o.quadril[1], w), z], rumo: carrega === 1 ? o.rumo : e.rumo + angulo(o.rumo - e.rumo) * w, curva: misturar(corre ? 0.18 : e.curva, o.curva, w), maos: carrega === 1 ? [this.sobe(o.maos[0], mx, mz, w), this.sobe(o.maos[1], mx, mz, w)] : [mix(e.maos[0], o.maos[0], w), mix(e.maos[1], o.maos[1], w)], olha: mix(e.olha, o.olha, w), pega: misturar(e.pega, o.pega, w) };
  }
  private sobe(m: V3, mx: number, mz: number, w: number): V3 { return [m[0] + mx, m[1] + (1 - w) * 0.42, m[2] + mz]; }
  private carrega(i: number, t: Time): boolean { const p = POSTOS[i]!.papel; return t.troca && ((p === 'poe' && t.u < 3.9) || (p === 'tira' && t.u > 2.12)); }
  /** `vem` diz se o carro está chegando ou parado; `servico`, o andamento da parada; `carro`, onde ele parou. */
  passar(k: number, dt: number, vem: boolean, servico: Parada | null, carro: Atendido | null, rodas: Rodas): void {
    const t = this.times[k]!, v = this.vagas[k]!, perto = this.visto; if (servico || vem) t.dorme = 0; else if (t.p <= 0) { t.dorme += dt; if (t.dorme > 1.2) return; }
    t.t += dt; t.andou = true; const saindo = t.livre > 0 && t.livre < ESPERA_SAIR; t.p = saindo ? t.p : limitar(t.p + (vem && !(servico?.livre) ? dt / 2.3 : -dt / 2.6), 0, 1);
    if (servico) { t.parou = true; t.u = regua(servico); t.troca = servico.pedido.composto !== null; t.livre = servico.livre ? t.livre + dt : 0; const cheio = servico.pedido.litros > 0, fim = servico.abastece; t.encaixe = cheio && !servico.livre ? Math.min(suave(0.12, 0.62, servico.t), 1 - suave(fim - 0.4, fim - 0.05, servico.t)) : Math.max(0, t.encaixe - dt * 4); }
    else if (t.parou) { t.livre += dt; t.encaixe = Math.max(0, t.encaixe - dt * 4); if (t.p <= 0) { t.parou = false; t.livre = 0; t.u = 0; t.troca = false; t.novo = null; } }
    if (carro) { if (!t.parou || servico) { t.velho = carro.velho; t.novo = carro.novo; } if (!t.parou) { t.troca = carro.novo !== null; t.asa = carro.asa ? 0 : null; } }
    if (servico) t.asa = servico.pedido.asa ? limitar(servico.t / Math.max(0.1, servico.troca), 0, 1) : null; else if (t.p <= 0) t.asa = null;
    t.recua = andar(t.recua, recuo(t.parou, t.livre > 0), dt * 2.4); t.afasta = t.parou && t.p > 0 ? andar(t.afasta, t.livre || (t.troca && t.u > 5.7) ? 1 : 0, dt / 0.75) : 0;
    // Quem para fora da marca obriga a equipe a se ajeitar em volta do carro.
    if (servico && carro) { const s = 1 - Math.exp(-dt * 7); t.dx += (carro.x - v.x - t.dx) * s; t.dz += (carro.z - v.z - t.dz) * s; t.dr += (angulo(carro.rumo - v.rumo) - t.dr) * s; } else if (t.p <= 0) t.dx = t.dz = t.dr = 0;
    t.base.makeRotationY(v.rumo + t.dr).setPosition(v.x + t.dx, v.y, v.z + t.dz);
    for (let i = 0; i < POR_EQUIPE; i++) { const c = t.corpos[i]!; c.passar(dt, this.ordem(i, k, t), t.p >= 1 ? 17 : 11); c.gravar(this.tropa.dados, (k * POR_EQUIPE + i) * 288, t.base); }
    this.equipar(k, t, v, rodas, perto);
  }
  private equipar(k: number, t: Time, v: Vaga, rodas: Rodas, perto: boolean): void {
    const g = v.garagem, b = t.base, lado = (i: number): readonly [number, number] => { const o = this.ordem(i, k, t), p = trabalhar(POSTOS[i]!, this.situacao(t, g)); return [o.quadril[0] - p.quadril[0], o.quadril[2] - p.quadril[2]]; }, w = suave(0.62, 1, t.p), sobe = (1 - w) * 0.42;
    POSTOS.forEach((p, i) => {
      if (p.papel === 'pistola') { const a = pistola(p, t.troca ? t.u : 0), [x, z] = lado(i), recua = p.s * t.recua, de: V3 = [a[0] + x + recua, a[1] + sobe, a[2] + z]; this.por('pistola', k * 4 + p.roda, b, de, [de[0] + p.s, de[1] + (1 - w) * 0.6, de[2]]); }
      if (p.papel === 'macacoF' || p.papel === 'macacoT') { const tras = p.papel === 'macacoT', a = macaco(tras, t.u, t.troca), [x0, z] = lado(i), [mx, mz] = desvioDoMacaco(tras, this.situacao(t, g)), x = x0 + mx, dz = z + mz, j = k * 2 + (tras ? 1 : 0), pe: V3 = [a.pe[0] + x, a.pe[1], a.pe[2] + dz], d = tras ? -1 : 1; this.por('macaco', j, b, pe, [pe[0], pe[1], pe[2] + d]); this.por('alavanca', j, b, pe, [a.ponta[0] + x, a.ponta[1], a.ponta[2] + dz]); }
      if (p.papel === 'placa') { const [x, z] = lado(i), a = disco(g, t.livre ? 1 : 0), mao: V3 = [g * 1.65 + x, t.livre ? 1.3 : 1.12, 3.63 + z], de: V3 = [a[0] + x, a[1], a[2] + z], n = Math.hypot(de[0] - mao[0], de[1] - mao[1], de[2] - mao[2]); this.por('cabo', k, b, mao, de, n); this.por('disco', k, b, de, null); this.ferro.disco.setColorAt(k, t.livre && t.livre < 2.5 ? this.cor.setRGB(0.08, 1.9, 0.32) : this.cor.setRGB(1.7, 0.07, 0.04)); this.ferro.disco.instanceColor!.needsUpdate = true; }
      if (p.papel === 'mangueira') { const [x, z] = lado(i), a = bico(g, t.encaixe), r = g * t.recua, de: V3 = [a[0] + x + r, a[1], a[2] + z]; this.por('bico', k, b, de, [de[0] + g, de[1] + 0.32, de[2]]); this.pendurar(k, b, [de[0] + g * 0.4, de[1] + 0.13, de[2]], g); }
      // As rodas nas mãos usam o mesmo desenho das do carro.
      if (t.troca && (p.papel === 'tira' || p.papel === 'poe') && t.p > 0.03) { const a = p.papel === 'tira' ? rodaVelha(p, t.u) : rodaNova(p, t.u), c = p.papel === 'tira' ? t.velho : t.novo; if (a && c) { const [x, z] = lado(i); this.l.compose(this.a.set(a[0] + x, a[1] + sobe, a[2] + z), this.q.setFromAxisAngle(this.b.set(0, 1, 0), limitar(Math.abs(a[2] - (p.d > 0 ? 1.75 : -1.6)) - 0.1, 0, 0.6) * p.s * p.d * (p.papel === 'tira' ? -0.8 : 0.8)), this.um.set(p.roda < 2 ? 0.31 : 0.4, 1, 1)); this.um.set(1, 1, 1); rodas.por(perto && !this.leve ? 'perto' : 'longe', this.m.multiplyMatrices(b, this.l), c); } }
    });
  }
  /** Mangueira do braço suspenso até o bico, com a barriga que o peso faz. */
  private pendurar(k: number, b: THREE.Matrix4, fim: V3, g: 1 | -1): void {
    const ini: V3 = [g * 3.56, 2.76, -0.42], ponto = (s: number): V3 => [misturar(ini[0], fim[0], s), misturar(ini[1], fim[1], s) - Math.sin(Math.PI * s) * 0.45, misturar(ini[2], fim[2], s)];
    for (let i = 0; i < GOMOS; i++) { const a = ponto(i / GOMOS), c = ponto((i + 1) / GOMOS), n = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); this.por('gomo', k * GOMOS + i, b, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c, n * 1.12); }
  }
  /** As equipes só são desenhadas com a câmera perto dos boxes. Chamar depois de `passar` em todas. */
  /** Só entra na lista a equipe que aparece na imagem; nos primeiros quadros entram todas, para a placa preparar o desenho. */
  ver(camera: THREE.Camera): void {
    const olho = camera.position, quem = this.quem; quem.length = 0; this.vista.setFromProjectionMatrix(this.lente.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); this.vistas++;
    this.vagas.forEach((v, k) => { this.roda.center.set(v.x, v.y + 1, v.z); const d2 = (v.x - olho.x) ** 2 + (v.z - olho.z) ** 2; if (d2 < (this.leve ? 35 * 35 : 130 * 130) && (this.vistas < 6 || d2 < 144 || this.vista.intersectsSphere(this.roda))) for (let i = 0; i < POR_EQUIPE; i++) quem.push({ linha: k * POR_EQUIPE + i, time: k, x: v.x, z: v.z }); });
    this.visto = quem.length > 0; this.tropa.listar(quem, olho, this.leve); const mexeu = this.times.some((t) => t.andou); if (mexeu) this.tropa.mudou(); for (const t of this.times) t.andou = false;
    for (const m of Object.values(this.ferro)) { m.visible = this.visto; if (mexeu) m.instanceMatrix.needsUpdate = true; }
  }
  soltar(): void { this.tropa.soltar(); for (const x of Object.values(this.ferro)) { x.removeFromParent(); x.geometry.dispose(); (x.material as THREE.Material).dispose(); x.dispose(); } }
}
