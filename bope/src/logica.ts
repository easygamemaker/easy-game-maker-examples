/**
 * Regras do jogo, sem three.js e sem tela: roda no Node e é o que os testes cobrem.
 * Toda função devolve um valor novo; nada aqui muda o que recebeu.
 */

export interface Ponto {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Caixa {
  readonly min: Ponto;
  readonly max: Ponto;
}

export const PASSO = 1 / 60;
export const OLHO = 1.66;
export const OLHO_AGACHADO = 1.02;
export const RAIO_JOGADOR = 0.32;

// --- O morro ------------------------------------------------------------------------------

/** Trechos da subida, do pé (z = 8) ao alto (z = -56): plano, escada, praça, escada, alto. */
export const TRECHOS = [
  { de: 12, ate: -6, y0: 0, y1: 0 },
  { de: -6, ate: -13.2, y0: 0, y1: 2.88 },
  { de: -13.2, ate: -27, y0: 2.88, y1: 2.88 },
  { de: -27, ate: -34.2, y0: 2.88, y1: 5.76 },
  { de: -34.2, ate: -60, y0: 5.76, y1: 5.76 },
] as const;
export const DEGRAU = { profundidade: 0.4, altura: 0.16 } as const;

/** Altura do chão em cada ponto da subida; nas escadas, a rampa que passa pelos degraus. */
export function chao(z: number): number {
  for (const t of TRECHOS) if (z >= t.ate) return z >= t.de ? t.y0 : t.y0 + ((t.de - z) / (t.de - t.ate)) * (t.y1 - t.y0);
  return TRECHOS[TRECHOS.length - 1]?.y1 ?? 0;
}

// --- Acaso repetível ----------------------------------------------------------------------

export function sorteio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Raios --------------------------------------------------------------------------------

/** Distância até a caixa, ou Infinity. `d` tem comprimento 1. */
export function raioCaixa(o: Ponto, d: Ponto, c: Caixa): number {
  let perto = 0;
  let longe = Infinity;
  for (const e of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[e]) < 1e-9) {
      if (o[e] < c.min[e] || o[e] > c.max[e]) return Infinity;
      continue;
    }
    const a = (c.min[e] - o[e]) / d[e];
    const b = (c.max[e] - o[e]) / d[e];
    perto = Math.max(perto, Math.min(a, b));
    longe = Math.min(longe, Math.max(a, b));
  }
  return perto <= longe ? perto : Infinity;
}

export function raioEsfera(o: Ponto, d: Ponto, centro: Ponto, raio: number): number {
  const [x, y, z] = [o.x - centro.x, o.y - centro.y, o.z - centro.z];
  const b = x * d.x + y * d.y + z * d.z;
  const delta = b * b - (x * x + y * y + z * z - raio * raio);
  if (delta < 0) return Infinity;
  const t = -b - Math.sqrt(delta);
  return t >= 0 ? t : Infinity;
}

export const maisPerto = (o: Ponto, d: Ponto, caixas: readonly Caixa[]): number =>
  caixas.reduce((menor, c) => Math.min(menor, raioCaixa(o, d, c)), Infinity);

export function direcao(de: Ponto, para: Ponto): { d: Ponto; distancia: number } {
  const [x, y, z] = [para.x - de.x, para.y - de.y, para.z - de.z];
  const distancia = Math.max(1e-6, Math.hypot(x, y, z));
  return { d: { x: x / distancia, y: y / distancia, z: z / distancia }, distancia };
}

export function enxerga(de: Ponto, para: Ponto, caixas: readonly Caixa[]): boolean {
  const { d, distancia } = direcao(de, para);
  return maisPerto(de, d, caixas) >= distancia - 0.05;
}

// --- Fuzil --------------------------------------------------------------------------------

export const PENTE = 30;
export const RESERVA_INICIAL = 150;
export const TEMPO_RECARGA = 2.1;
export const CADENCIA = 0.1;

export interface Fuzil {
  readonly pente: number;
  readonly reserva: number;
  readonly recarga: number;
  readonly espera: number;
}

export const novoFuzil = (): Fuzil => ({ pente: PENTE, reserva: RESERVA_INICIAL, recarga: 0, espera: 0 });
export const podeAtirar = (f: Fuzil): boolean => f.pente > 0 && f.recarga <= 0 && f.espera <= 0;
export const atirar = (f: Fuzil): Fuzil => (podeAtirar(f) ? { ...f, pente: f.pente - 1, espera: f.espera + CADENCIA } : f);
export const podeRecarregar = (f: Fuzil): boolean => f.recarga <= 0 && f.pente < PENTE && f.reserva > 0;
export const recarregar = (f: Fuzil): Fuzil => (podeRecarregar(f) ? { ...f, recarga: TEMPO_RECARGA } : f);

export function passarFuzil(f: Fuzil, dt: number): Fuzil {
  // A sobra negativa de um quadro conta no próximo tiro: sem isso a cadência dependeria dos quadros.
  const espera = Math.max(-dt, f.espera - dt);
  if (f.recarga <= 0) return { ...f, espera };
  const recarga = f.recarga - dt;
  if (recarga > 0) return { ...f, espera, recarga };
  const entra = Math.min(PENTE - f.pente, f.reserva);
  return { pente: f.pente + entra, reserva: f.reserva - entra, recarga: 0, espera };
}

// --- Jogador ------------------------------------------------------------------------------

export const VIDA = 100;
const DESCANSO = 4;
const CURA_POR_SEGUNDO = 28;

export interface Jogador {
  readonly vida: number;
  /** Segundos desde o último dano: a vida volta sozinha depois de um tempo a salvo. */
  readonly calma: number;
}

export const novoJogador = (): Jogador => ({ vida: VIDA, calma: DESCANSO });
export const ferir = (j: Jogador, dano: number): Jogador => (j.vida <= 0 ? j : { vida: Math.max(0, j.vida - dano), calma: 0 });

export function passarJogador(j: Jogador, dt: number): Jogador {
  if (j.vida <= 0) return j;
  const calma = j.calma + dt;
  return { calma, vida: calma > DESCANSO ? Math.min(VIDA, j.vida + CURA_POR_SEGUNDO * dt) : j.vida };
}

// --- Inimigos -----------------------------------------------------------------------------

export type Estado = 'correr' | 'mirar' | 'atingido' | 'morto';

export interface Inimigo {
  readonly id: number;
  readonly pos: Ponto;
  readonly rota: readonly Ponto[];
  readonly estado: Estado;
  readonly vida: number;
  /** Para onde olha, em radianos: 0 é +z, na direção de quem sobe. */
  readonly giro: number;
  readonly tempo: number;
  /** Segundos até o próximo tiro, e quantos faltam na rajada. */
  readonly gatilho: number;
  readonly rajada: number;
}

const CORRIDA = 4.3;
const REACAO = 0.75;
const TEMPO_ATINGIDO = 0.34;
export const ALTURA_PEITO = 1.25;
export const ALTURA_CABECA = 1.62;

export function novoInimigo(id: number, nasce: Ponto, posto: Ponto): Inimigo {
  // Sai da porta para o meio da viela, segue por ela e entra no posto: assim não cruza parede.
  const meio = (z: number): Ponto => ({ x: 0, y: chao(z), z });
  const rota = nasce.x === posto.x && nasce.z === posto.z ? [] : [meio(nasce.z), meio(posto.z), posto];
  return { id, pos: nasce, rota, estado: rota.length ? 'correr' : 'mirar', vida: 100, giro: 0, tempo: 0, gatilho: REACAO, rajada: 3 };
}

export type Acerto = 'cabeca' | 'corpo';
export const DANO: Readonly<Record<Acerto, number>> = { cabeca: 100, corpo: 35 };

/** Onde o tiro pega: cabeça e três esferas do tronco às pernas, que seguem o corpo de perto. */
export function acertar(o: Ponto, d: Ponto, i: Inimigo): { parte: Acerto; distancia: number } | null {
  if (i.estado === 'morto') return null;
  const em = (y: number): Ponto => ({ x: i.pos.x, y: i.pos.y + y, z: i.pos.z });
  const cabeca = raioEsfera(o, d, em(ALTURA_CABECA), 0.15);
  const corpo = Math.min(raioEsfera(o, d, em(1.22), 0.27), raioEsfera(o, d, em(0.86), 0.25), raioEsfera(o, d, em(0.42), 0.23));
  if (cabeca === Infinity && corpo === Infinity) return null;
  return cabeca <= corpo ? { parte: 'cabeca', distancia: cabeca } : { parte: 'corpo', distancia: corpo };
}

export function atingir(i: Inimigo, parte: Acerto): Inimigo {
  if (i.estado === 'morto') return i;
  const vida = i.vida - DANO[parte];
  return vida <= 0 ? { ...i, vida: 0, estado: 'morto', tempo: 0, rota: [] } : { ...i, vida, estado: 'atingido', tempo: 0 };
}

const girar = (de: number, para: number, quanto: number): number => {
  const falta = Math.atan2(Math.sin(para - de), Math.cos(para - de));
  return de + falta * Math.min(1, quanto);
};

export interface PassoInimigo {
  readonly inimigo: Inimigo;
  readonly atirou: boolean;
}

export function passarInimigo(i: Inimigo, olho: Ponto, caixas: readonly Caixa[], acaso: () => number, dt: number): PassoInimigo {
  const tempo = i.tempo + dt;
  const parado = (inimigo: Inimigo): PassoInimigo => ({ inimigo, atirou: false });
  if (i.estado === 'morto') return parado({ ...i, tempo });
  if (i.estado === 'atingido') {
    if (tempo < TEMPO_ATINGIDO) return parado({ ...i, tempo });
    return parado({ ...i, tempo: 0, estado: i.rota.length ? 'correr' : 'mirar', gatilho: Math.max(i.gatilho, 0.35) });
  }
  const [destino, ...resto] = i.rota;
  if (destino) {
    const [dx, dz] = [destino.x - i.pos.x, destino.z - i.pos.z];
    const falta = Math.hypot(dx, dz);
    const anda = CORRIDA * dt;
    if (falta <= anda) {
      const pos = { ...destino, y: chao(destino.z) };
      return parado({ ...i, pos, rota: resto, tempo: resto.length ? tempo : 0, estado: resto.length ? 'correr' : 'mirar' });
    }
    const z = i.pos.z + (dz / falta) * anda;
    return parado({ ...i, tempo, pos: { x: i.pos.x + (dx / falta) * anda, y: chao(z), z }, giro: girar(i.giro, Math.atan2(dx, dz), dt * 12) });
  }
  const giro = girar(i.giro, Math.atan2(olho.x - i.pos.x, olho.z - i.pos.z), dt * 7);
  const boca: Ponto = { ...i.pos, y: i.pos.y + 1.4 };
  if (!enxerga(boca, olho, caixas)) return parado({ ...i, tempo, giro, gatilho: Math.max(i.gatilho, REACAO * 0.6) });
  const gatilho = i.gatilho - dt;
  if (gatilho > 0) return parado({ ...i, tempo, giro, gatilho });
  const acabou = i.rajada <= 1;
  return {
    atirou: true,
    inimigo: { ...i, tempo, giro, rajada: acabou ? 2 + Math.floor(acaso() * 4) : i.rajada - 1, gatilho: acabou ? 1 + acaso() * 1.3 : 0.12 },
  };
}

/** Chance de um tiro inimigo acertar: cai com a distância, com a corrida e com o jogador agachado. */
export function chanceDeAcerto(distancia: number, correndo: boolean, agachado: boolean): number {
  const base = Math.max(0.08, 0.5 - distancia * 0.012);
  return base * (correndo ? 0.55 : 1) * (agachado ? 0.7 : 1);
}

export const DANO_INIMIGO = 11;

// --- Missão -------------------------------------------------------------------------------

export interface Setor {
  readonly nome: string;
  /** O setor começa quando o jogador passa deste z. */
  readonly gatilho: number;
  readonly chegadas: readonly { readonly apos: number; readonly nasce: readonly [number, number]; readonly posto: readonly [number, number] }[];
}

/** Os becos por onde eles chegam, fora da vista de quem sobe. */
const BECO = { pracaE: [-7, -20], pracaD: [7, -20], altoE: [-7, -47], altoD: [7, -47] } as const;

export const SETORES: readonly Setor[] = [
  {
    nome: 'Suba a escadaria',
    gatilho: 100,
    chegadas: [
      { apos: 0, nasce: [0.9, -13.8], posto: [0.9, -13.8] },
      { apos: 1.5, nasce: BECO.pracaE, posto: [-1.3, -14.4] },
      { apos: 6, nasce: BECO.pracaD, posto: [1.5, -11] },
    ],
  },
  {
    nome: 'Tome a pracinha',
    gatilho: -11.5,
    chegadas: [
      { apos: 0, nasce: BECO.pracaD, posto: [3.2, -25] },
      { apos: 1, nasce: BECO.pracaE, posto: [-3.4, -24.4] },
      { apos: 4, nasce: BECO.pracaD, posto: [0.8, -26.4] },
      { apos: 8, nasce: BECO.pracaE, posto: [-3.4, -18] },
    ],
  },
  {
    nome: 'Chegue ao alto do morro',
    gatilho: -26,
    chegadas: [
      { apos: 0, nasce: BECO.altoE, posto: [-0.9, -35] },
      { apos: 1, nasce: BECO.altoD, posto: [3, -41] },
      { apos: 4, nasce: BECO.altoE, posto: [-3, -39] },
      { apos: 7, nasce: BECO.altoD, posto: [1.2, -38.2] },
      { apos: 10, nasce: BECO.altoE, posto: [-1.6, -44] },
    ],
  },
];

export interface Missao {
  readonly setor: number;
  readonly tempo: number;
  readonly enviados: number;
  readonly ativo: boolean;
}

export const novaMissao = (): Missao => ({ setor: 0, tempo: 0, enviados: 0, ativo: false });
export const total = SETORES.reduce((n, s) => n + s.chegadas.length, 0);

export interface PassoMissao {
  readonly missao: Missao;
  readonly nascem: readonly { readonly nasce: Ponto; readonly posto: Ponto }[];
  readonly evento: 'comecou' | 'limpou' | 'venceu' | null;
}

export function passarMissao(m: Missao, z: number, vivos: number, dt: number): PassoMissao {
  const setor = SETORES[m.setor];
  if (!setor) return { missao: m, nascem: [], evento: null };
  if (!m.ativo) {
    if (z > setor.gatilho) return { missao: m, nascem: [], evento: null };
    return { missao: { ...m, ativo: true, tempo: 0, enviados: 0 }, nascem: [], evento: 'comecou' };
  }
  const tempo = m.tempo + dt;
  const prontos = setor.chegadas.slice(m.enviados).filter((c) => c.apos <= tempo);
  const ponto = ([x, zz]: readonly [number, number]): Ponto => ({ x, y: chao(zz), z: zz });
  const nascem = prontos.map((c) => ({ nasce: ponto(c.nasce), posto: ponto(c.posto) }));
  const enviados = m.enviados + prontos.length;
  if (enviados === setor.chegadas.length && !nascem.length && vivos === 0) {
    const ultimo = m.setor === SETORES.length - 1;
    return { missao: { setor: m.setor + 1, tempo: 0, enviados: 0, ativo: false }, nascem, evento: ultimo ? 'venceu' : 'limpou' };
  }
  return { missao: { ...m, tempo, enviados }, nascem, evento: null };
}

// --- Botijões -----------------------------------------------------------------------------

export interface Botijao {
  readonly pos: Ponto;
  readonly inteiro: boolean;
}

/** Sempre perto de um posto inimigo: um tiro bem dado resolve mais que uma rajada. */
export const BOTIJOES: readonly (readonly [x: number, z: number])[] = [
  [1.55, -13.5], [-1.3, -25.4], [3.9, -25.7], [-4.2, -18.7], [1.35, -35.1], [3.9, -41.7], [-3.9, -39.6], [-2.5, -44.7],
];
export const novosBotijoes = (): readonly Botijao[] => BOTIJOES.map(([x, z]) => ({ pos: { x, y: chao(z), z }, inteiro: true }));

export const RAIO_EXPLOSAO = 5;
/** Dano no peito de quem está perto: mata até uns 3 m e cai a zero na borda. */
export function danoDaExplosao(centro: Ponto, alvo: Ponto): number {
  const d = Math.hypot(alvo.x - centro.x, alvo.y - centro.y, alvo.z - centro.z);
  return d >= RAIO_EXPLOSAO ? 0 : Math.round(Math.min(1, ((RAIO_EXPLOSAO - d) / RAIO_EXPLOSAO) * 2.4) * 110);
}

export const acertarBotijao = (o: Ponto, d: Ponto, b: Botijao): number =>
  b.inteiro ? raioCaixa(o, d, { min: { x: b.pos.x - 0.19, y: b.pos.y, z: b.pos.z - 0.19 }, max: { x: b.pos.x + 0.19, y: b.pos.y + 0.52, z: b.pos.z + 0.19 } }) : Infinity;

/** Estoura o botijão e, em cadeia, todo outro que a explosão alcança. Devolve os centros, na ordem. */
export function estourar(botijoes: readonly Botijao[], qual: number): { readonly botijoes: readonly Botijao[]; readonly centros: readonly Ponto[] } {
  const fila = [qual];
  const foram = new Set<number>();
  for (let n = fila.shift(); n !== undefined; n = fila.shift()) {
    const b = botijoes[n];
    if (!b?.inteiro || foram.has(n)) continue;
    foram.add(n);
    botijoes.forEach((outro, k) => danoDaExplosao(b.pos, outro.pos) >= 60 && fila.push(k));
  }
  return { botijoes: botijoes.map((b, n) => (foram.has(n) ? { ...b, inteiro: false } : b)), centros: [...foram].flatMap((n) => botijoes[n]?.pos ?? []) };
}

/** A explosão tira a vida de uma vez; quem sobra fica atordoado, como em um tiro. */
export function explodirInimigo(i: Inimigo, centro: Ponto): Inimigo {
  const dano = danoDaExplosao(centro, i.pos);
  if (i.estado === 'morto' || dano === 0) return i;
  const vida = Math.max(0, i.vida - dano);
  return vida === 0 ? { ...i, vida, estado: 'morto', tempo: 0, rota: [] } : { ...i, vida, estado: 'atingido', tempo: 0 };
}
