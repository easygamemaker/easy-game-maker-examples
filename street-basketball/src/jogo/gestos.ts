/** Tempos e caminhos dos gestos capturados, traduzidos para as medidas do jogo. */
import dados from './tempos.json';
import { ARO_R, ARO_Y, GRAVIDADE, limitar, type Ponto } from './quadra.ts';

export interface Tempo {
  dur: number; chave: number; ar?: number[]; salto?: number; maoD: number[]; maoE: number[]; caminho: number[][];
  /** Altura do quadril a cada décimo de segundo, em comprimentos de perna. Só nos gestos com salto. */
  alto?: number[];
}
const TEMPOS = dados as unknown as Readonly<Record<string, Tempo>>;
export const tempoDe = (nome: string): Tempo => { const t = TEMPOS[nome]; if (!t) throw new Error(`Gesto sem captura: ${nome}`); return t; };

export type Tipo = 'arremesso' | 'bandeja' | 'enterrada' | 'toco' | 'passe' | 'roubo' | 'empurrao' | 'queda' | 'drible' | 'festa' | 'lamento';
/** Que mão segura a bola em cada captura: direita, esquerda ou as duas. */
const MAOS: Readonly<Record<string, 'D' | 'E' | 'DE'>> = { bandeja: 'E', enterrada1: 'DE', enterrada2: 'DE', arremesso: 'DE', arremessoLonge: 'DE', passe: 'DE', passeCorrendo: 'DE', toco1: 'E' };
export const maoDo = (nome: string): 'D' | 'E' | 'DE' => MAOS[nome] ?? 'D';

export interface Gesto {
  readonly nome: string; readonly tipo: Tipo;
  /** Segundos de jogo desde o começo do gesto. */
  t: number;
  readonly inicio: number;
  /** Quanto o tempo no ar é esticado para combinar com a altura do salto. */
  readonly esticar: number;
  /** Altura além da captura, em metros. */
  readonly sobe: number;
  readonly de: Ponto; readonly rumo: number;
  /** Onde o corpo tem de estar no instante-chave; sem alvo, segue o caminho da captura. */
  readonly alvo: Ponto | null;
  /** Velocidade que sobra da corrida, em metros por segundo: some aos poucos em `freia` segundos. */
  readonly embalo: Ponto; readonly freia: number;
  /** Segundos do pulinho de parada antes do arremesso; zero quando o atleta já estava parado. */
  readonly pulinho: number;
  /** As pernas seguem correndo e só o tronco faz o gesto. */
  readonly andando: boolean;
  readonly perna: number;
  feito: boolean;
  /** Centro do aro que recebe a enterrada. */
  readonly aro: Ponto | null;
  /** Corpo pendurado no aro depois de cravar. */
  pendura: Pendura | null;
}

export interface Pendura {
  /** Altura do quadril ao cravar, pendurado de braço esticado e de volta ao chão. */
  readonly crava: number; readonly baixo: number; readonly chao: number;
  /** Do quadril à mão, em metros. */
  readonly corpo: number;
  /** Segundos pendurado, a partir da cravada; nulo enquanto segura. */
  solta: number | null;
  /** Segundos de queda depois de soltar. */
  queda: number;
}

/** Comprimento da perna a partir da altura do atleta. */
export const pernaDe = (altura: number): number => altura * 0.47;

export interface Opcoes { rumo: number; de: Ponto; altura: number; alvo?: Ponto; sobe?: number; inicio?: number; vel?: Ponto; pulinho?: number; andando?: boolean; aro?: Ponto }
export function novoGesto(nome: string, tipo: Tipo, o: Opcoes): Gesto {
  const c = tempoDe(nome), perna = pernaDe(o.altura), sobe = Math.max(0, o.sobe ?? 0);
  let esticar = 1;
  if (c.ar && sobe > 0) {
    // Salto mais alto fica mais tempo no ar: a queda livre decide quanto.
    const alto = (c.salto ?? 0) * perna + sobe;
    esticar = Math.max(1, (2 * Math.sqrt((2 * alto) / GRAVIDADE)) / (c.ar[2]! - c.ar[0]!));
  }
  const inicio = o.inicio ?? 0, pulinho = o.pulinho ?? 0, v = o.vel ?? { x: 0, z: 0 };
  // Do que o atleta trazia de velocidade, a captura já traz uma parte.
  const p = caminho(nome, inicio), q = caminho(nome, inicio + 0.1), dela = girar((q.x - p.x) * perna * 10, (q.z - p.z) * perna * 10, o.rumo);
  const embalo = pulinho ? v : { x: v.x - dela.x, z: v.z - dela.z };
  return { nome, tipo, t: 0, inicio, esticar, sobe, de: { x: o.de.x, z: o.de.z }, rumo: o.rumo, alvo: o.alvo ?? null, embalo, freia: Math.min(0.45, Math.max(0.2, (c.ar?.[0] ?? 0.6) - inicio)), pulinho, andando: o.andando ?? false, perna, feito: false, aro: o.aro ?? null, pendura: null };
}

/** Segundo da captura que corresponde ao segundo `t` do jogo. */
export function tempoNaCaptura(g: Gesto, t = g.t): number {
  const c = tempoDe(g.nome), x = t + g.inicio, p = g.pendura;
  if (p && t > quandoSolta(g)) {
    const tau = t - quandoSolta(g), h = Math.min(tau, p.solta ?? tau), fica = c.chave + 0.06 * (1 - Math.exp(-h * 9)), pousa = c.ar![2]!;
    if (p.solta === null || tau <= p.solta) return fica;
    return tau < p.solta + p.queda ? fica + ((pousa - fica) * (tau - p.solta)) / p.queda : pousa + tau - p.solta - p.queda;
  }
  if (!c.ar || g.esticar === 1) return x;
  const [a, , b] = c.ar as [number, number, number], longo = (b - a) * g.esticar;
  if (x <= a) return x;
  return x < a + longo ? a + (x - a) / g.esticar : x - longo + (b - a);
}
/** O inverso: em que segundo do jogo chega o instante `s` da captura. */
export function tempoNoJogo(g: Gesto, s: number): number {
  const c = tempoDe(g.nome);
  if (!c.ar || g.esticar === 1 || s <= c.ar[0]!) return s - g.inicio;
  const [a, , b] = c.ar as [number, number, number];
  return (s < b ? a + (s - a) * g.esticar : s + (b - a) * (g.esticar - 1)) - g.inicio;
}
export const quandoSolta = (g: Gesto): number => tempoNoJogo(g, tempoDe(g.nome).chave);
export function duracao(g: Gesto): number {
  const c = tempoDe(g.nome), p = g.pendura;
  if (!p) return tempoNoJogo(g, c.dur);
  return p.solta === null ? Infinity : quandoSolta(g) + p.solta + p.queda + c.dur - c.ar![2]!;
}
export const noAr = (g: Gesto): boolean => { const a = tempoDe(g.nome).ar, s = tempoNaCaptura(g); return !!a && s > a[0]! && s < a[2]!; };

/** Altura extra do salto no instante atual. */
export function subida(g: Gesto): number {
  const a = tempoDe(g.nome).ar;
  // No chão a captura já agacha sozinha: nada de altura extra.
  if (g.pendura && caindo(g) >= 1) return 0;
  if (a && g.pendura && g.t > quandoSolta(g)) return Math.max(0, alturaPendurado(g, g.pendura) - quadril(g.nome, tempoNaCaptura(g), g.perna));
  if (!a || !g.sobe) return 0;
  const u = (tempoNaCaptura(g) - a[0]!) / (a[2]! - a[0]!);
  return u <= 0 || u >= 1 ? 0 : g.sobe * 4 * u * (1 - u);
}

const girar = (x: number, z: number, r: number): Ponto => ({ x: x * Math.cos(r) + z * Math.sin(r), z: -x * Math.sin(r) + z * Math.cos(r) });

function caminho(nome: string, s: number): Ponto {
  const c = tempoDe(nome), u = limitar(s * 10, 0, c.caminho.length - 1), i = Math.min(c.caminho.length - 2, Math.floor(u)), f = u - i;
  const a = c.caminho[i]!, b = c.caminho[i + 1]!;
  return { x: a[0]! + (b[0]! - a[0]!) * f, z: a[1]! + (b[1]! - a[1]!) * f };
}

/** Metros que o embalo ainda leva o corpo até o instante `t`. */
function sobra(g: Gesto, t: number): number {
  if (g.pulinho) return Math.min(t, g.pulinho) * 0.72;
  const u = limitar(t / g.freia, 0, 1);
  return (g.freia / 3) * (1 - (1 - u) ** 3);
}
/** Altura do pulinho de parada, em metros. */
export function saltito(g: Gesto): number {
  if (!g.pulinho || g.t >= g.pulinho) return 0;
  const u = g.t / g.pulinho;
  return 0.32 * u * (1 - u);
}

/** Posição do corpo no gesto: segue a captura, gasta o embalo e, com alvo, chega nele no instante-chave. */
export function lugar(g: Gesto): Ponto {
  if (g.pendura && g.aro && g.t > quandoSolta(g)) return lugarPendurado(g, g.pendura, g.aro);
  const c = tempoDe(g.nome), s = tempoNaCaptura(g), ini = caminho(g.nome, g.inicio), p = caminho(g.nome, s), e = sobra(g, g.t);
  const r = girar((p.x - ini.x) * g.perna, (p.z - ini.z) * g.perna, g.rumo), x = g.de.x + r.x + g.embalo.x * e, z = g.de.z + r.z + g.embalo.z * e;
  if (!g.alvo) return { x, z };
  const kp = caminho(g.nome, c.chave), chave = girar((kp.x - ini.x) * g.perna, (kp.z - ini.z) * g.perna, g.rumo), fim = sobra(g, 9);
  const fx = g.alvo.x - g.de.x - chave.x - g.embalo.x * fim, fz = g.alvo.z - g.de.z - chave.z - g.embalo.z * fim;
  // A diferença até o alvo cresce na corrida e termina no voo, sem mudar de velocidade no instante de sair do chão.
  const a = Math.max(g.inicio + 0.05, c.ar?.[0] ?? c.chave * 0.4), corre = a - g.inicio, voa = Math.max(0.05, c.chave - a), w = corre / (corre + 2 * voa);
  const f = w * limitar((s - g.inicio) / corre, 0, 1) ** 2 + (1 - w) * limitar((s - a) / voa, 0, 1);
  return { x: x + fx * f, z: z + fz * f };
}

/** Mão que segura a bola no instante-chave, relativa ao corpo e já girada. `y` em metros, sem o salto extra. */
export function maoNaChave(nome: string, perna: number, rumo: number): { x: number; y: number; z: number } {
  const c = tempoDe(nome), m = maoDo(nome), a = m === 'E' ? c.maoE : c.maoD, b = m === 'D' ? c.maoD : c.maoE;
  const p = girar(((a[0]! + b[0]!) / 2) * perna, ((a[2]! + b[2]!) / 2) * perna, rumo);
  return { x: p.x, y: ((a[1]! + b[1]!) / 2) * perna + 0.1 * perna, z: p.z };
}

// --- Enterrada ----------------------------------------------------------------------------

/** Do quadril ao aro com o braço esticado, em alturas do atleta; e quanto o quadril passa disso ao cravar. */
const ALCANCE = 0.56, ACIMA = 0.2;
/** Quadril atrás da borda da frente do aro no instante de cravar, em metros. */
const ATRAS = 0.42;
/** Depois de cravar: segundos mínimos e máximos com a mão no aro. */
export const PENDURA_MIN = 0.2, PENDURA_MAX = 1.1;

/** Altura do quadril na captura, em metros. */
function quadril(nome: string, s: number, perna: number): number {
  const a = tempoDe(nome).alto!, u = limitar(s * 10, 0, a.length - 1), i = Math.min(a.length - 2, Math.floor(u));
  return (a[i]! + (a[i + 1]! - a[i]!) * (u - i)) * perna + 0.07;
}
/** Altura extra do salto para a mão passar por cima do aro. */
export function sobeParaCravar(nome: string, altura: number): number {
  const c = tempoDe(nome), a = c.ar!, u = (c.chave - a[0]!) / (a[2]! - a[0]!);
  return Math.max(0, (ARO_Y - ALCANCE * altura + ACIMA - quadril(nome, c.chave, pernaDe(altura))) / (4 * u * (1 - u)));
}
export const lugarDeCravar = (aro: Ponto, rumo: number): Ponto => ({ x: aro.x - Math.sin(rumo) * (ARO_R + ATRAS), z: aro.z - Math.cos(rumo) * (ARO_R + ATRAS) });

export function pendurar(g: Gesto, altura: number): void {
  const c = tempoDe(g.nome);
  g.pendura = { crava: quadril(g.nome, c.chave, g.perna) + subida(g), baixo: ARO_Y - ALCANCE * altura, chao: quadril(g.nome, c.ar![2]!, g.perna), corpo: ALCANCE * altura, solta: null, queda: 0 };
}
export function soltarAro(g: Gesto): void {
  const p = g.pendura;
  if (!p || p.solta !== null) return;
  p.solta = g.t - quandoSolta(g);
  p.queda = Math.max(0.12, Math.sqrt((2 * Math.max(0.05, alturaPendurado(g, p) - p.chao)) / GRAVIDADE));
}

/** O corpo desce até esticar o braço, sem tranco, e ao soltar cai em queda livre. */
function alturaPendurado(g: Gesto, p: Pendura): number {
  const tau = g.t - quandoSolta(g), em = (t: number): number => p.baixo - 0.05 * Math.sin(Math.min(Math.PI, t * 9)) * Math.exp(-t * 2) + (p.crava - p.baixo) * (1 + 12 * t) * Math.exp(-12 * t);
  if (p.solta === null || tau <= p.solta) return em(tau);
  const q = tau - p.solta;
  return Math.max(p.chao, em(p.solta) - (GRAVIDADE * q * q) / 2);
}
/** Ângulo do balanço, em radianos: negativo com o corpo atrás do aro, positivo com as pernas à frente. */
export function balanco(g: Gesto): number {
  const p = g.pendura;
  if (!p) return 0;
  const tau = g.t - quandoSolta(g), t = limitar(tau, 0, p.solta ?? tau);
  return anguloEm(p, t);
}
function anguloEm(p: Pendura, t: number): number {
  const w = Math.sqrt(GRAVIDADE / p.corpo);
  return Math.exp(-0.7 * t) * (-Math.asin(ATRAS / p.corpo) * Math.cos(w * t) + 0.42 * Math.sin(w * t));
}
/** Progresso da queda depois de soltar o aro, de 0 a 1. */
export function caindo(g: Gesto): number {
  const p = g.pendura;
  return !p || p.solta === null ? 0 : limitar((g.t - quandoSolta(g) - p.solta) / p.queda, 0, 1);
}
/** Segundos depois do pouso até o corpo absorver a queda e os braços voltarem à captura. */
const ABSORVE = 0.14;
/** Quanto os braços já deixaram de ser guiados, de 0 (no aro) a 1; só em 1 o atleta pode sair correndo. */
export function refeito(g: Gesto): number {
  const p = g.pendura;
  if (!p) return 1;
  return p.solta === null ? 0 : limitar((g.t - quandoSolta(g) - p.solta - p.queda * 0.45) / (p.queda * 0.55 + ABSORVE), 0, 1);
}
function lugarPendurado(g: Gesto, p: Pendura, aro: Ponto): Ponto {
  const tau = g.t - quandoSolta(g), h = p.solta ?? tau, t = Math.min(tau, h), voo = limitar(tau - h, 0, p.queda);
  const v = ((anguloEm(p, h) - anguloEm(p, Math.max(0, h - 0.02))) / 0.02) * p.corpo;
  const d = -ARO_R + p.corpo * Math.sin(anguloEm(p, t)) + v * voo, c = tempoDe(g.nome), b = caminho(g.nome, c.ar![2]!), s = caminho(g.nome, Math.max(c.ar![2]!, tempoNaCaptura(g)));
  const r = girar((s.x - b.x) * g.perna, (s.z - b.z) * g.perna, g.rumo);
  return { x: aro.x + Math.sin(g.rumo) * d + r.x, z: aro.z + Math.cos(g.rumo) * d + r.z };
}

/** Correndo, a enterrada sai com uma mão na maioria das vezes; parado ou devagar, com as duas. */
export function escolherCravada(corre: boolean, acaso: number): 'voadora' | 'ponte' | 'enterrada1' | 'enterrada2' {
  if (corre) return acaso < 0.45 ? 'voadora' : acaso < 0.65 ? 'ponte' : acaso < 0.85 ? 'enterrada1' : 'enterrada2';
  return acaso < 0.5 ? 'enterrada1' : 'enterrada2';
}
