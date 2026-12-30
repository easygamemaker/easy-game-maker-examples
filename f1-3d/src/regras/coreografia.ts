/** O que cada um dos 16 mecânicos faz a cada instante. Só contas: a cena transforma as metas em corpo. Eixos do carro: x para a esquerda, y para cima, z para a frente. */
import type { Fase, Parada } from './box.ts';
import { limitar, misturar, suave } from './comum.ts';

export type V3 = readonly [number, number, number];
export type Papel = 'pistola' | 'tira' | 'poe' | 'macacoF' | 'macacoT' | 'mangueira' | 'placa' | 'asa';
/** `s` é o lado (1 esquerda), `roda` o índice da roda e `d` para onde, em z, a roda sai. */
export interface Posto { readonly papel: Papel; readonly roda: number; readonly s: 1 | -1; readonly d: 1 | -1 }
const CUBOS: readonly V3[] = [[0.8, 0.36, 1.75], [-0.8, 0.36, 1.75], [0.8, 0.36, -1.6], [-0.8, 0.36, -1.6]];
export const POSTOS: readonly Posto[] = [
  ...CUBOS.flatMap((c, roda): Posto[] => (['pistola', 'tira', 'poe'] as const).map((papel) => ({ papel, roda, s: c[0] > 0 ? 1 : -1, d: c[2] > 0 ? 1 : -1 }))),
  { papel: 'macacoF', roda: -1, s: 1, d: 1 }, { papel: 'macacoT', roda: -1, s: 1, d: -1 }, { papel: 'mangueira', roda: -1, s: 1, d: 1 }, { papel: 'placa', roda: -1, s: 1, d: 1 },
];
/** Os dois que trocam o bico; só saem da fila quando ele está quebrado. */
export const POSTOS_DA_ASA: readonly Posto[] = [{ papel: 'asa', roda: -1, s: 1, d: 1 }, { papel: 'asa', roda: -1, s: -1, d: 1 }];
/** Medidas do corpo, em metros: do quadril ao ombro, meio ombro e alcance do ombro ao punho. */
export const TRONCO = 0.4, OMBRO = 0.2, BRACO = 0.52;
/** O carro sobe 9 cm no macaco. */
export const ERGUE = 0.09;
export interface Ordem { readonly quadril: V3; readonly rumo: number; /** Tronco para a frente, em radianos. */ readonly curva: number; readonly maos: readonly [V3, V3]; readonly olha: V3; /** 0 mão aberta, 1 fechada. */ readonly pega: number }

const ORDEM: Readonly<Record<Fase, number>> = { sobe: 0, solta: 1, tira: 2, poe: 3, aperta: 4, desce: 5, espera: 6, verde: 7 };
/** Uma régua só para a troca: 0 é o carro parando, 6 o carro no chão, 7 a luz verde. */
export const regua = (p: Parada | null): number => (!p ? 0 : p.fase === 'espera' ? 6 : ORDEM[p.fase] + (p.fase === 'verde' ? 0 : p.andamento));
type Marca = readonly [quando: number, ...valores: number[]];
/** Valores entre marcas, com começo e fim macios em cada trecho. */
export function trilha(u: number, marcas: readonly Marca[]): number[] {
  let i = 0; while (i < marcas.length - 1 && marcas[i + 1]![0] < u) i++;
  const a = marcas[i]!, b = marcas[Math.min(i + 1, marcas.length - 1)]!, t = b[0] > a[0] ? suave(a[0], b[0], u) : 1;
  return a.slice(1).map((v, k) => misturar(v, b[k + 1]!, t));
}
const juntar = (a: V3, b: V3, t: number): V3 => [misturar(a[0], b[0], t), misturar(a[1], b[1], t), misturar(a[2], b[2], t)];
const esquerda = (r: number): V3 => [Math.cos(r), 0, -Math.sin(r)];

/** Põe o corpo atrás das mãos: os ombros ficam a uma distância confortável delas, e o quadril desce o que precisar. */
export function apoiar(maos: readonly [V3, V3], rumo: number, curva: number, longe = 0.3, acima = 0.26): V3 {
  const m = juntar(maos[0], maos[1], 0.5), sn = Math.sin(rumo), cs = Math.cos(rumo), o = longe + Math.sin(curva) * TRONCO;
  return [m[0] - sn * o, limitar(m[1] + acima - Math.cos(curva) * TRONCO, 0.4, 0.985), m[2] - cs * o];
}
export function ombro(o: Pick<Ordem, 'quadril' | 'rumo' | 'curva'>, lado: 0 | 1): V3 {
  const e = esquerda(o.rumo), k = lado ? -OMBRO : OMBRO, f = Math.sin(o.curva) * TRONCO;
  return [o.quadril[0] + Math.sin(o.rumo) * f + e[0] * k, o.quadril[1] + Math.cos(o.curva) * TRONCO, o.quadril[2] + Math.cos(o.rumo) * f + e[2] * k];
}
/** Da medida da roda (para fora, altura, ao longo) para a do carro. */
const daRoda = (p: Posto, fora: number, y: number, ao: number): V3 => { const c = CUBOS[p.roda]!; return [c[0] + p.s * fora, y, c[2] + p.d * ao]; };

/** Roda velha na mão de quem tira: nula enquanto ainda está no carro. */
export function rodaVelha(p: Posto, u: number): V3 | null {
  if (u < 2.12) return null;
  const [o, y, a] = trilha(u, [[2.12, 0, 0.45, 0], [2.42, 0.42, 0.47, 0.02], [2.85, 0.72, 0.5, 0.6], [3.5, 1.2, 0.37, 0.9]]); return daRoda(p, o!, y!, a!);
}
/** Roda nova: espera de pé no chão e some quando o cubo do carro a recebe. */
export function rodaNova(p: Posto, u: number): V3 | null {
  if (u >= 3.9) return null;
  const [o, y, a] = trilha(u, [[2.2, 1.35, 0.37, -0.74], [2.95, 0.78, 0.5, -0.62], [3.45, 0.42, 0.47, -0.02], [3.88, 0, 0.45, 0]]); return daRoda(p, o!, y!, a!);
}
/** Ponta da pistola: encosta na porca, recua para a roda passar e volta. */
export function pistola(p: Posto, u: number): V3 {
  const [o, y, a] = trilha(u, [[0, 0.62, 0.42, 0], [0.75, 0.2, 0.45, 0], [2, 0.2, 0.45, 0], [2.3, 0.86, 0.62, 0], [3.7, 0.86, 0.6, 0], [4.08, 0.2, 0.45, 0], [5, 0.2, 0.45, 0], [5.6, 0.8, 0.5, 0]]); return daRoda(p, o!, y!, a!);
}
/** Alavanca do macaco: pé, ponta e quanto ela já desceu. Nula fora do serviço. */
export function macaco(tras: boolean, u: number, troca: boolean): { pe: V3; ponta: V3; baixa: number } {
  const d = tras ? -1 : 1, [baixa, longe] = trilha(troca ? u : 0, [[0, 0, 0.5], [0.45, 0, 0], [0.95, 1, 0], [5.05, 1, 0], [5.8, 0, 0], [6.6, 0, 0.5]]), pe: V3 = [0, 0.1, d * ((tras ? 2.62 : 2.9) + longe!)], ang = misturar(1.02, 0.42, baixa!);
  return { pe, ponta: [0, 0.1 + Math.sin(ang) * 1.02, pe[2] + d * Math.cos(ang) * 1.02], baixa: baixa! };
}
/** Para onde o bico vai em cada parte da troca, em metros a partir do lugar dele. Na metade, o velho dá lugar ao novo. */
export function bicoNoAr(f: number, g: 1 | -1): V3 { const [x, y, z] = trilha(f, [[0.13, 0, 0, 0], [0.24, 0, 0.35, 0.9], [0.47, 3.3, 0.5, 2.8], [0.53, 3.3, 0.5, 2.8], [0.76, 0, 0.35, 0.9], [0.87, 0, 0, 0]]); return [g * x!, y!, z!]; }
/** Bico da mangueira; `c` vai de 0 (afastado) a 1 (encaixado). */
export const bico = (g: 1 | -1, c: number): V3 => [g * misturar(1.05, 0.62, c), misturar(0.82, 0.56, c), -0.42];
/** Disco da placa na frente do piloto; sobe quando libera. */
export const disco = (g: 1 | -1, livre: number): V3 => [g * misturar(0.3, 1.5, livre), misturar(1.12, 2.55, livre), misturar(3.25, 3.7, livre)];

const EM_PE = 0.985;
/** Para onde vai o macaco da frente antes da largada: para o lado e para longe da placa. */
const AFASTA = [1.95, 1.35] as const;
/** `recua` pedido em cada momento; quem anima chega lá aos poucos. */
export const recuo = (parou: boolean, livre: boolean): number => (livre ? 0.55 : parou ? 0 : 0.35);
/** Quanto os macacos saem da linha do carro, em x e z. */
export function desvioDoMacaco(tras: boolean, q: Pick<Situacao, 'garagem' | 'afasta' | 'parou' | 'asa'>): readonly [number, number] {
  // Com troca de bico, a frente do carro fica livre: o macaco da frente espera do outro lado.
  if (!tras && q.asa !== undefined) return [-q.garagem * 1.95, 1.7];
  return tras ? [q.garagem * (q.parou ? 1.7 * suave(0, 0.85, q.afasta) : 1.45), 0] : [q.garagem * AFASTA[0] * suave(0, 0.75, q.afasta), AFASTA[1] * suave(0.35, 1, q.afasta) + (q.parou ? 0 : 0.7)];
}
/** Parado, com os braços soltos ao lado do corpo. */
export function descansar(x: number, z: number, rumo: number, balanco = 0): Ordem {
  const e = esquerda(rumo), sn = Math.sin(rumo), cs = Math.cos(rumo), mao = (k: number, f: number): V3 => [x + e[0] * k + sn * f, 0.9, z + e[2] * k + cs * f];
  return { quadril: [x, EM_PE, z], rumo, curva: 0.04 + Math.abs(balanco) * 0.25, maos: [mao(0.3, 0.06 + balanco), mao(-0.3, 0.06 - balanco)], olha: [x + sn * 6, 1.5, z + cs * 6], pega: 0.35 };
}
/** Fila junto da garagem, em duas fileiras, olhando a via. */
export const fila = (i: number, g: 1 | -1): { x: number; z: number; rumo: number } => ({ x: g * (4.1 + (i % 2) * 0.75), z: (i - 7.5) * 0.6, rumo: -g * (Math.PI / 2) + (((i * 7) % 5) - 2) * 0.09 });

export interface Situacao { readonly u: number; readonly garagem: 1 | -1; /** Vai trocar os pneus. */ readonly troca: boolean; /** Mangueira: 0 longe, 1 encaixada. */ readonly encaixe: number; readonly livre: boolean; readonly parou: boolean; /** Metros que todos abrem para o carro passar. */ readonly recua: number; /** Andamento da troca do bico, de 0 a 1; sem ela, ausente. */ readonly asa?: number; /** Saída do macaco da frente, de 0 a 1. */ readonly afasta: number; /** Segundos, para o tremor da pistola. */ readonly t: number }
export function trabalhar(p: Posto, q: Situacao): Ordem {
  const u = q.troca ? q.u : 0, g = q.garagem, recua = q.recua;
  if (p.papel === 'pistola') {
    const c = CUBOS[p.roda]!, b = pistola(p, u), rumo = -p.s * Math.PI / 2, treme = (u > 1 && u < 2) || (u > 4.1 && u < 5) ? Math.sin(q.t * 190) * 0.004 : 0, fora = b[0] + p.s * (recua + treme), acena = q.troca && u > 5.3 ? suave(5.3, 5.8, u) * (q.livre ? 0 : 1) : 0;
    const base: readonly [V3, V3] = [[fora + p.s * 0.2, b[1] + 0.01, c[2] + p.s * 0.05], [fora + p.s * 0.33, b[1] - 0.09, c[2] - p.s * 0.02]], quadril = apoiar(base, rumo, 0.62), alto = ombro({ quadril, rumo, curva: 0.62 }, 1);
    // Porca apertada: a mão direita sobe para avisar.
    return { quadril, rumo, curva: 0.62, maos: [base[0], juntar(base[1], [alto[0] + p.s * 0.08, alto[1] + 0.46, alto[2]], acena)], olha: [c[0], 0.42, c[2]], pega: misturar(1, 0.1, acena) };
  }
  if (p.papel === 'tira' || p.papel === 'poe') {
    const sai = p.papel === 'tira' ? 1 : -1, c = CUBOS[p.roda]!, espera = daRoda(p, 0, 0.45, 0), w = p.papel === 'tira' ? rodaVelha(p, u) ?? espera : rodaNova(p, u) ?? espera;
    // Uma mão na banda, do lado do corpo, e a outra por cima. Antes e depois da roda, as mãos esperam um pouco fora.
    const solta = p.papel === 'tira' ? 1 - suave(0.8, 1.9, u) : suave(3.95, 4.5, u), dz = p.d * sai, rumo = Math.atan2(-p.s * 0.72, -dz * 0.7), fora = solta * (0.52 + (p.papel === 'tira' ? recua : 0)) + (p.papel === 'poe' ? recua * suave(3.9, 4, u) : 0);
    const banda: V3 = [w[0] + p.s * (0.02 + fora), w[1] + 0.02, w[2] + dz * (0.37 + solta * (p.papel === 'poe' && p.d > 0 ? 0.34 : p.papel === 'poe' ? 0.08 : 0.2))], topo: V3 = [w[0] + p.s * (0.14 + fora), w[1] + 0.3, w[2] + dz * (0.2 + solta * (p.papel === 'poe' && p.d > 0 ? 0.3 : p.papel === 'poe' ? 0.06 : 0.16))];
    // A esquerda fica com o ponto que estiver mais à esquerda do corpo.
    const e = esquerda(rumo), naEsq = (banda[0] - topo[0]) * e[0] + (banda[2] - topo[2]) * e[2] > 0, maos: readonly [V3, V3] = naEsq ? [banda, topo] : [topo, banda], curva = misturar(0.72, 0.5, solta);
    return { quadril: apoiar(maos, rumo, curva, 0.27, 0.2), rumo, curva, maos, olha: solta > 0.5 ? [c[0], 0.4, c[2]] : w, pega: 0.45 * (1 - solta) + 0.2 };
  }
  if (p.papel === 'macacoF' || p.papel === 'macacoT') {
    const tras = p.papel === 'macacoT', m = macaco(tras, u, q.troca), rumo = tras ? 0 : Math.PI, l = esquerda(rumo);
    // O de trás espera ao lado até o carro passar; o da frente sai do caminho antes da largada.
    const [x, dz] = desvioDoMacaco(tras, q), z = m.ponta[2] + dz, curva = misturar(0.12, 0.62, m.baixa);
    const maos: readonly [V3, V3] = [[x + l[0] * 0.17, m.ponta[1], z], [x - l[0] * 0.17, m.ponta[1], z]]; return { quadril: apoiar(maos, rumo, curva, 0.24, 0.3), rumo, curva, maos, olha: [x, 0.4, tras ? -2 : 2], pega: 1 };
  }
  if (p.papel === 'asa') {
    const f = q.asa ?? 0, n = bicoNoAr(f, g), sai = q.parou ? suave(0.88, 1, f) : 1, rumo = Math.PI, l = esquerda(rumo), x = n[0] + p.s * misturar(0.5, 1.75, sai), y = misturar(0.24 + n[1], 0.72, sai), z = 2.86 + n[2] + sai * (p.s === g ? 2.1 : 0.7), curva = misturar(misturar(0.95, 0.35, limitar(n[1] / 0.35, 0, 1)), 0.1, sai);
    const maos: readonly [V3, V3] = [[x + l[0] * 0.2, y, z], [x - l[0] * 0.2, y, z]]; return { quadril: apoiar(maos, rumo, curva, 0.2, 0.3), rumo, curva, maos, olha: [n[0], 0.3 + n[1], 2.4 + n[2]], pega: 0.7 * (1 - sai) };
  }
  if (p.papel === 'mangueira') {
    const b = bico(g, q.encaixe), rumo = -g * Math.PI / 2, x = b[0] + g * recua, maos: readonly [V3, V3] = g > 0 ? [[x + 0.16, b[1] + 0.03, b[2] + 0.02], [x + 0.42, b[1] + 0.12, b[2] - 0.03]] : [[x - 0.42, b[1] + 0.12, b[2] + 0.03], [x - 0.16, b[1] + 0.03, b[2] - 0.02]], curva = misturar(0.2, 0.42, q.encaixe);
    return { quadril: apoiar(maos, rumo, curva, 0.24, 0.24), rumo, curva, maos, olha: b, pega: 1 };
  }
  const x = g * 1.95, z = 3.75, rumo = -g * 2.15, d = disco(g, q.livre ? 1 : 0), cabo: V3 = [x - g * 0.3, q.livre ? 1.3 : 1.12, z - 0.12], dir: V3 = [d[0] - cabo[0], d[1] - cabo[1], d[2] - cabo[2]], n = Math.hypot(...dir) || 1, ao = (k: number): V3 => [cabo[0] + (dir[0] / n) * k, cabo[1] + (dir[1] / n) * k, cabo[2] + (dir[2] / n) * k];
  const maos: readonly [V3, V3] = g > 0 ? [ao(0), ao(0.24)] : [ao(0.24), ao(0)]; const q0 = apoiar(maos, rumo, 0.08, 0.26, 0.3); return { quadril: [q0[0], EM_PE, q0[2]], rumo, curva: 0.08, maos, olha: [0, 0.9, 1], pega: 1 };
}
