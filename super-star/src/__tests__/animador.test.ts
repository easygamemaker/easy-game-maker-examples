import { existsSync, readFileSync } from 'node:fs';
import { Bone, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Animador, type Situacao } from '../anim/animador.ts';
import { O } from '../anim/comum.ts';
import { Movimentos } from '../anim/movimentos.ts';
import { MOLDES, criarGesto, type NomeGesto } from '../jogo/gestos.ts';

/** Boneco mínimo com os ossos do gerador, na pose de braços soltos. */
function boneco(): { raiz: Group; malha: SkinnedMesh } {
  const l: [string, string | null, number, number, number][] = [['Hips', null, 0, 0.98, 0], ['Spine02', 'Hips', 0, 1.08, 0], ['Spine01', 'Spine02', 0, 1.2, 0], ['Spine', 'Spine01', 0, 1.32, 0], ['neck', 'Spine', 0, 1.5, 0], ['Head', 'neck', 0, 1.58, 0]];
  for (const [s, k] of [['Left', 1], ['Right', -1]] as const) l.push([`${s}Shoulder`, 'Spine', 0.05 * k, 1.45, 0], [`${s}Arm`, `${s}Shoulder`, 0.17 * k, 1.44, 0], [`${s}ForeArm`, `${s}Arm`, 0.36 * k, 1.25, 0], [`${s}Hand`, `${s}ForeArm`, 0.53 * k, 1.08, 0], [`${s}Hand_End`, `${s}Hand`, 0.62 * k, 0.99, 0], [`${s}UpLeg`, 'Hips', 0.1 * k, 0.93, 0], [`${s}Leg`, `${s}UpLeg`, 0.1 * k, 0.51, 0.01], [`${s}Foot`, `${s}Leg`, 0.1 * k, 0.09, 0], [`${s}ToeBase`, `${s}Foot`, 0.1 * k, 0.03, 0.13]);
  const por = new Map<string, Bone>(), onde = new Map(l.map(([n, , x, y, z]) => [n, new Vector3(x, y, z)])), raiz = new Group(), cena = new Group(); raiz.add(cena);
  for (const [n, pai] of l) { const b = new Bone(); b.name = n; b.position.copy(onde.get(n)!); if (pai) { b.position.sub(onde.get(pai)!); por.get(pai)!.add(b); } else cena.add(b); por.set(n, b); }
  raiz.updateMatrixWorld(true); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(12), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(12), 4));
  const malha = new SkinnedMesh(g, new MeshBasicMaterial()); cena.add(malha); malha.bind(new Skeleton([...por.values()])); return { raiz, malha };
}
const ARQ = 'public/mov/movimentos.bin', longe = new Vector3(30, 0.11, 0);
const base = (o: Partial<Situacao> = {}): Situacao => ({ x: 0, z: 0, rumo: 0, vx: 0, vz: 0, gesto: null, marcando: false, goleiro: false, segura: false, toque: null, bola: longe, ...o });
// O arquivo de movimentos não vai para o repositório; sem ele não há o que conferir.
describe.skipIf(!existsSync(ARQ))('animador', () => {
  const novo = (): Animador => { const b = readFileSync(ARQ), { raiz, malha } = boneco(); return new Animador(raiz, malha, new Movimentos(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)); };
  const osso = (a: Animador, n: string): Vector3 => a.esq.ossos[O[n]!]!.getWorldPosition(new Vector3());
  it('o pé de apoio não escorrega em nenhuma velocidade', () => {
    for (const v of [1.2, 2.6, 4, 5.9, 8.1]) { const a = novo(), ini: (Vector3 | null)[] = [null, null]; let z = 0, pior = 0; for (let i = 0; i < 240; i++) { z += v / 60; a.passar(base({ z, vz: v }), 1 / 60, 'cheio'); if (i > 40) for (const s of [0, 1]) { const t = a.esq.travas[s]!, p = osso(a, s ? 'peD' : 'peE'); if (t.preso) { ini[s] ??= p; pior = Math.max(pior, Math.hypot(p.x - ini[s]!.x, p.z - ini[s]!.z)); } else ini[s] = null; } } expect(pior).toBeLessThan(0.03); }
  });
  it('nenhum gesto dá salto de um quadro para o outro nem afunda no gramado', () => {
    for (const nome of Object.keys(MOLDES) as NomeGesto[]) {
      const a = novo(), g = criarGesto(nome); let ant: Vector3[] | null = null, pior = 0, fundo = 9; for (let i = 0; i < 30; i++) a.passar(base({ vz: 3, z: i * 0.05 }), 1 / 60, 'cheio');
      for (let i = 0; g.t < g.dur; i++) { g.t += 1 / 60; a.passar(base({ z: 1.5, gesto: g }), 1 / 60, 'cheio'); const l = ['cabeca', 'quadril', 'maoE', 'maoD', 'peE', 'peD'].map((n) => osso(a, n)); if (ant && i > 7) l.forEach((p, k) => { pior = Math.max(pior, p.distanceTo(ant![k]!)); }); fundo = Math.min(fundo, ...l.map((p) => p.y)); ant = l; }
      expect(pior, nome).toBeLessThan(nome === 'roleta' ? 0.45 : 0.42); expect(fundo, nome).toBeGreaterThan(0.02);
    }
  });
  it('a chuteira encosta na bola no contato', () => { const a = novo(), g = criarGesto('passe'); for (let i = 0; i < 20; i++) a.passar(base(), 1 / 60, 'cheio'); while (g.t < g.chave) { g.t += 1 / 60; a.passar(base({ gesto: g }), 1 / 60, 'cheio'); } const p = osso(a, 'dedosD'), f = p.clone().sub(osso(a, 'peD')).setY(0).normalize(), bola = p.clone().addScaledVector(f, 0.07 + 0.11 + 0.15).setY(0.11); g.alvo = { x: bola.x, y: bola.y, z: bola.z }; a.passar(base({ gesto: g, bola }), 1 / 600, 'cheio'); const q = osso(a, 'dedosD').addScaledVector(f, 0.07); expect(Math.hypot(q.x - bola.x, q.z - bola.z)).toBeLessThan(0.11 + 0.03); });
  it('as luvas seguram a bola na frente do corpo', () => { const a = novo(), bola = new Vector3(0, 1.05, 0.36); for (let i = 0; i < 30; i++) a.passar(base({ segura: true, goleiro: true, bola }), 1 / 60, 'cheio'); for (const l of ['E', 'D'] as const) expect(Math.abs(a.esq.palma(l, 0, new Vector3()).distanceTo(bola) - 0.11)).toBeLessThan(0.05); });
  it('corridas de lado e de costas usam os próprios movimentos', () => { const a = novo(); for (const [vx, vz, nome] of [[3, 0, 'trotaE'], [-3, 0, 'trotaD'], [0, -2.5, 'trotaTras'], [0, 5, 'frente'], [0, 0, 'parado']] as const) { for (let i = 0; i < 12; i++) a.passar(base({ vx, vz }), 1 / 60, 'leve'); expect(a.chaveAtual).toBe(nome); } });
});
