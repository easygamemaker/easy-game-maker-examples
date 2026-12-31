/** O estado de uma partida. */
import type { Bola } from './bola.ts';
import type { Time } from './campo.ts';
import type { Gesto, NomeGesto } from './gestos.ts';

export interface Atributos { vel: number; passe: number; chute: number; desarme: number; forca: number; reflexo: number }
export interface Comando { mx: number; mz: number; corre: boolean; /** Anda de frente para a bola. */ encara: boolean }
export type Acao = 'passe' | 'lancamento' | 'enfiada' | 'chute' | 'bote' | 'carrinho' | 'tesoura' | 'simula' | 'drible';
export interface Pedido { acao: Acao; forca: number; mx: number; mz: number; /** Segundos em que o pedido ainda vale. */ vale: number; alvo?: number }
export interface Atleta {
  id: number; time: Time; papel: number; num: number; nome: string; goleiro: boolean; at: Atributos;
  x: number; z: number; vx: number; vz: number; rumo: number; energia: number;
  cmd: Comando; pedido: Pedido | null; gesto: Gesto | null;
  /** Segundos sem poder tocar na bola, logo depois de chutar ou errar um bote. */
  livre: number;
  /** Segundos até o próximo toque da condução e desde o último. */
  toque: number; desdeToque: number; rumoToque: number;
  /** Protegido por um drible. */
  dribla: number; amarelos: number; expulso: boolean; pensa: number; faltas: number;
}
/** Disputa de pênaltis: o que cada time já converteu ou perdeu. */
export interface Disputa { feitos: [boolean[], boolean[]]; vez: Time; /** Cobrança já decidida, esperando a próxima. */ valeu: boolean; vencedor: Time | null }
export type Fase = 'cobranca' | 'jogo' | 'parando' | 'gol' | 'intervalo' | 'fim';
export type TipoParada = 'saida' | 'lateral' | 'escanteio' | 'tiroMeta' | 'falta' | 'penalti';
/** Como a bola sai na falta direta. */
export type Efeito = 'esquerda' | 'direita' | 'forte' | 'rasteira';
/** Ponto do gol para onde a cobrança aponta. */
export interface Mira { z: number; y: number; efeito: Efeito }
export interface Corrida { t: number; de: { x: number; z: number }; para: { x: number; z: number }; rumo: [number, number] }
export interface Parada {
  tipo: TipoParada; time: Time; x: number; z: number; t: number; cobrador: number; indireta: boolean;
  mira: Mira | null; corrida: Corrida | null; /** Segundos até o pé encontrar a bola, depois do pedido. */ bate: number | null; /** A quantos segundos do contato veio o segundo toque. */ toque: number | null;
}
export type NomeEvento = 'chute' | 'passe' | 'toque' | 'trave' | 'rede' | 'gol' | 'defesa' | 'apito' | 'falta' | 'amarelo' | 'vermelho' | 'impedimento' | 'escanteio' | 'lateral' | 'tiroMeta' | 'penalti' | 'vantagem' | 'intervalo' | 'fim' | 'corte' | 'simulacao' | 'desarme' | 'fora';
export interface Evento { nome: NomeEvento; time: Time; quem: number; forca: number; t: number }
export interface Dificuldade { nome: string; /** Reação do goleiro e intervalo entre decisões, em segundos. */ reacao: number; pensa: number; erro: number; pressao: number; vel: number }
export interface Numeros { chutes: number; noGol: number; posse: number; passes: number; certos: number; faltas: number; defesas: number; escanteios: number; impedimentos: number }

export interface Partida {
  atletas: Atleta[]; bola: Bola; dono: Atleta | null; ultimo: Atleta | null;
  /** Goleiro ou cobrador de lateral com a bola nas mãos. */
  naMao: Atleta | null; maoT: number;
  receptor: number; placar: [number, number]; fase: Fase; faseT: number; parada: Parada | null;
  relogio: number; duracao: number; /** 3 e 4 são a prorrogação. */ metade: 1 | 2 | 3 | 4; sentido: [1 | -1, 1 | -1];
  humano: { time: Time | null; sel: number; troca: number; /** Lado do gol apontado na defesa de um pênalti. */ lado: number }; dif: [Dificuldade, Dificuldade];
  sorte: () => number; prev: Float32Array; prevT: number; impedidos: number[];
  /** Último chute a gol ainda vivo. */
  tiro: { t: number; time: Time; quem: number } | null;
  vantagem: { t: number; parada: Parada } | null;
  /** Quem forma a barreira nesta cobrança, e o lado em que o goleiro aposta no pênalti (dois quando adivinha de vez). */
  barreira: number[]; palpite: number | null;
  eventos: Evento[]; numeros: [Numeros, Numeros]; tempo: number;
  arbitro: { x: number; z: number; vx: number; vz: number; rumo: number; gesto: Gesto | null };
  /** Precisa sair um vencedor: gols de cada time no jogo de ida, ou zeros. */ decide: readonly [number, number] | null; disputa: Disputa | null;
  autor: number; ultimoPasse: { de: number; time: Time; t: number } | null; forma: [number, number]; quadro: number;
}
export type { Gesto, NomeGesto };
