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

/** O chão é feito de retas: basta olhar a linha em cada quina entre os dois pontos. */
const morroNoMeio = (de: Ponto, para: Ponto): boolean =>
  TRECHOS.some(({ ate: z, y1 }) => (z - de.z) * (z - para.z) < 0 && de.y + ((para.y - de.y) * (z - de.z)) / (para.z - de.z) < y1);

export function enxerga(de: Ponto, para: Ponto, caixas: readonly Caixa[]): boolean {
  const { d, distancia } = direcao(de, para);
  return !morroNoMeio(de, para) && maisPerto(de, d, caixas) >= distancia - 0.05;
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

const RESERVA_CHEIA = 240;
/** Munição recolhida de quem caiu. */
export const municiar = (f: Fuzil, balas: number): Fuzil => ({ ...f, reserva: Math.min(Math.max(RESERVA_CHEIA, f.reserva), f.reserva + balas) });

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
  /** Segundos sem ver o jogador. */
  readonly cego: number;
  readonly vigor: Vigor;
  readonly chefe: boolean;
  /** O chefão muda duas vezes, a cada terço de vida perdido. Nos outros é sempre 0. */
  readonly etapa: number;
}

/** Quanto um grupo é mais duro que o da primeira fase: multiplicam a reação, a pausa entre rajadas e a pontaria. */
export interface Vigor {
  readonly reacao: number;
  readonly folga: number;
  readonly pontaria: number;
}
export const VIGOR: Vigor = { reacao: 1, folga: 1, pontaria: 1 };

export const VIDA_CHEFE = 2100;
export const DANO_CHEFE = 8;
/** O chefão é maior que os outros: o corpo que recebe tiro cresce junto. */
export const PORTE_CHEFE = 1.1;
/** Onde ele para no alto do morro; a cada etapa vai para o seguinte. */
export const POSTOS_CHEFE: readonly (readonly [x: number, z: number])[] = [[0, -45], [2.8, -41.2], [-1.7, -44], [0.3, -49.5]];
const ETAPAS_CHEFE = 3;

const CORRIDA = 4.3;
const REACAO = 0.75;
const TEMPO_ATINGIDO = 0.34;
const TEMPO_ABALO = 1.1;
export const ALTURA_PEITO = 1.25;
export const ALTURA_CABECA = 1.62;

/** Sai para o meio da viela, segue por ela e entra no posto: assim não cruza parede. */
function rotaPara(de: Ponto, posto: Ponto): readonly Ponto[] {
  const meio = (z: number): Ponto => ({ x: 0, y: chao(z), z });
  return de.x === posto.x && de.z === posto.z ? [] : [meio(de.z), meio(posto.z), posto];
}
function rotaDoChefe(de: Ponto, qual: number): readonly Ponto[] {
  const [x, z] = POSTOS_CHEFE[qual % POSTOS_CHEFE.length] ?? [0, -45];
  return rotaPara(de, { x, y: chao(z), z });
}

export function novoInimigo(id: number, nasce: Ponto, posto: Ponto, { vigor = VIGOR, chefe = false }: { vigor?: Vigor; chefe?: boolean } = {}): Inimigo {
  const rota = rotaPara(nasce, posto);
  return { id, pos: nasce, rota, estado: rota.length ? 'correr' : 'mirar', vida: chefe ? VIDA_CHEFE : 100, giro: 0, tempo: 0, gatilho: REACAO * vigor.reacao, rajada: chefe ? 8 : 3, cego: 0, vigor, chefe, etapa: 0 };
}

export type Acerto = 'cabeca' | 'corpo';
export const DANO: Readonly<Record<Acerto, number>> = { cabeca: 100, corpo: 35 };

/** Onde o tiro pega: cabeça e três esferas do tronco às pernas, que seguem o corpo de perto. */
export function acertar(o: Ponto, d: Ponto, i: Inimigo): { parte: Acerto; distancia: number } | null {
  if (i.estado === 'morto') return null;
  const [porte, largo] = i.chefe ? [PORTE_CHEFE, 1.35] : [1, 1];
  const bola = (y: number, raio: number): number => raioEsfera(o, d, { x: i.pos.x, y: i.pos.y + y * porte, z: i.pos.z }, raio);
  const cabeca = bola(ALTURA_CABECA, 0.15 * porte);
  const corpo = Math.min(bola(1.22, 0.27 * largo), bola(0.86, 0.25 * largo), bola(0.42, 0.23 * largo));
  if (cabeca === Infinity && corpo === Infinity) return null;
  return cabeca <= corpo ? { parte: 'cabeca', distancia: cabeca } : { parte: 'corpo', distancia: corpo };
}

function machucar(i: Inimigo, dano: number): Inimigo {
  if (i.estado === 'morto' || dano <= 0) return i;
  const vida = Math.max(0, i.vida - dano);
  if (vida === 0) return { ...i, vida, estado: 'morto', tempo: 0, rota: [] };
  if (!i.chefe) return { ...i, vida, estado: 'atingido', tempo: 0 };
  // O chefão aguenta os tiros sem parar; só a mudança de etapa o abala, e ele troca de lugar.
  const etapa = Math.min(ETAPAS_CHEFE - 1, Math.floor((1 - vida / VIDA_CHEFE) * ETAPAS_CHEFE));
  if (etapa === i.etapa) return { ...i, vida };
  return { ...i, vida, etapa, estado: 'atingido', tempo: 0, rota: rotaDoChefe(i.pos, etapa) };
}

export const atingir = (i: Inimigo, parte: Acerto): Inimigo => machucar(i, DANO[parte]);

/** Um golpe derruba um comum; o chefão aguenta uns dezoito. */
export const DANO_FACA = 120;
export const cortar = (i: Inimigo): Inimigo => machucar(i, DANO_FACA);

const girar = (de: number, para: number, quanto: number): number => {
  const falta = Math.atan2(Math.sin(para - de), Math.cos(para - de));
  return de + falta * Math.min(1, quanto);
};

export interface PassoInimigo {
  readonly inimigo: Inimigo;
  readonly atirou: boolean;
}

/** Sem ver o jogador por este tempo, vai atrás dele: ninguém fica esquecido numa esquina. */
const PACIENCIA = 9;
function rotaDeCaca(de: Ponto, olho: Ponto): readonly Ponto[] {
  const falta = de.z - olho.z;
  const z = olho.z + Math.sign(falta || 1) * (Math.abs(falta) > 9 ? 8 : 3);
  return rotaPara(de, { x: 0, y: chao(z), z });
}

export function passarInimigo(i: Inimigo, olho: Ponto, caixas: readonly Caixa[], acaso: () => number, dt: number): PassoInimigo {
  const tempo = i.tempo + dt;
  const parado = (inimigo: Inimigo): PassoInimigo => ({ inimigo, atirou: false });
  if (i.estado === 'morto') return parado({ ...i, tempo });
  if (i.estado === 'atingido') {
    if (tempo < (i.chefe ? TEMPO_ABALO : TEMPO_ATINGIDO)) return parado({ ...i, tempo });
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
  if (!enxerga(boca, olho, caixas)) {
    if (i.cego > PACIENCIA) {
      const rota = rotaDeCaca(i.pos, olho);
      return parado({ ...i, tempo: 0, giro, cego: 0, estado: rota.length ? 'correr' : 'mirar', rota });
    }
    return parado({ ...i, tempo, giro, cego: i.cego + dt, gatilho: Math.max(i.gatilho, REACAO * 0.6 * i.vigor.reacao) });
  }
  const gatilho = i.gatilho - dt;
  if (gatilho > 0) return parado({ ...i, tempo, giro, gatilho, cego: 0 });
  if (i.rajada > 1) return { atirou: true, inimigo: { ...i, tempo, giro, rajada: i.rajada - 1, gatilho: 0.12 } };
  if (!i.chefe) return { atirou: true, inimigo: { ...i, tempo, giro, rajada: 2 + Math.floor(acaso() * 4), gatilho: (1 + acaso() * 1.3) * i.vigor.folga } };
  // Rajada longa, pausa para o jogador responder e, às vezes, outro lugar.
  const rota = acaso() < 0.35 ? rotaDoChefe(i.pos, Math.floor(acaso() * POSTOS_CHEFE.length)) : [];
  return { atirou: true, inimigo: { ...i, tempo, giro, rota, estado: rota.length ? 'correr' : 'mirar', rajada: 8 + i.etapa * 2 + Math.floor(acaso() * 4), gatilho: 2 - i.etapa * 0.3 } };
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
  readonly chegadas: readonly { readonly apos: number; readonly nasce: readonly [number, number]; readonly posto: readonly [number, number]; readonly chefe?: boolean }[];
}

/** Os becos por onde eles chegam, fora da vista de quem sobe. */
export const BECO = { pracaE: [-7, -20], pracaD: [7, -20], altoE: [-7, -47], altoD: [7, -47] } as const;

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
export interface PassoMissao {
  readonly missao: Missao;
  readonly nascem: readonly { readonly nasce: Ponto; readonly posto: Ponto; readonly chefe: boolean }[];
  readonly evento: 'comecou' | 'limpou' | 'venceu' | null;
}

export function passarMissao(m: Missao, z: number, vivos: number, dt: number, setores: readonly Setor[] = SETORES): PassoMissao {
  const setor = setores[m.setor];
  if (!setor) return { missao: m, nascem: [], evento: null };
  if (!m.ativo) {
    if (z > setor.gatilho) return { missao: m, nascem: [], evento: null };
    return { missao: { ...m, ativo: true, tempo: 0, enviados: 0 }, nascem: [], evento: 'comecou' };
  }
  const tempo = m.tempo + dt;
  const prontos = setor.chegadas.slice(m.enviados).filter((c) => c.apos <= tempo);
  const ponto = ([x, zz]: readonly [number, number]): Ponto => ({ x, y: chao(zz), z: zz });
  const nascem = prontos.map((c) => ({ nasce: ponto(c.nasce), posto: ponto(c.posto), chefe: c.chefe === true }));
  const enviados = m.enviados + prontos.length;
  if (enviados === setor.chegadas.length && !nascem.length && vivos === 0) {
    const ultimo = m.setor === setores.length - 1;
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

/** Um botijão perto do chefão vale por uns dez tiros. */
const EXPLOSAO_NO_CHEFE = 3;

/** A explosão tira a vida de uma vez; quem sobra fica atordoado, como em um tiro. */
export function explodirInimigo(i: Inimigo, centro: Ponto): Inimigo {
  return machucar(i, danoDaExplosao(centro, i.pos) * (i.chefe ? EXPLOSAO_NO_CHEFE : 1));
}
