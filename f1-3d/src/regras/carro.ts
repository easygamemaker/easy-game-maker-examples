/**
 * Física do carro: modelo de dois eixos, com aderência limitada por eixo.
 * Hot path: mutates in place for per-frame speed.
 */
import { G, andar, limitar, misturar } from './comum.ts';

export const MASSA = 800, POTENCIA = 760_000, MU = 1.72;
/** Força do ar por velocidade ao quadrado: contra o movimento e para baixo. */
export const ARRASTO = 0.93, PRESSAO = 2.7;
/** Desaceleração máxima dos freios, em m/s². */
export const FORCA_FREIO = 48;
export const EIXOS = 3.35;
const FRENTE = 1.75, TRAS = 1.6, INERCIA = 1150, ALTURA = 0.3, KG_POR_LITRO = 0.75;
const B = 15, C = 1.45, PICO = 0.115;
/** Velocidade máxima de cada marcha, em m/s. */
export const MARCHAS = [27, 38, 49, 60, 70, 80, 90, 101] as const;

export interface Comando { virar: number; acelerar: number; frear: number; impulso: boolean; marcha: -1 | 0 | 1 }
export interface Ajudas { readonly freio: boolean; readonly tracao: boolean; readonly estabilidade: number; readonly cambio: boolean; readonly box: boolean; readonly linha: boolean; /** Quanto o carro acompanha a curva sozinho, de 0 a 1. */ readonly guia: number; /** Freia sozinho quando a curva não perdoaria. */ readonly freia: boolean }
export const FACIL: Ajudas = { freio: true, tracao: true, estabilidade: 5, cambio: true, box: true, linha: true, guia: 0.8, freia: true };
export const MEDIO: Ajudas = { freio: true, tracao: true, estabilidade: 4, cambio: true, box: false, linha: true, guia: 0.6, freia: false };
export const REAL: Ajudas = { freio: false, tracao: false, estabilidade: 3.2, cambio: false, box: false, linha: false, guia: 0, freia: false };
export interface Ambiente { aderencia: number; /** Freio do piso, em g. */ arrasto: number; /** De 0 a 1, atrás de outro carro. */ vacuo: number; /** Subida positiva. */ ladeira: number; /** Motor da equipe, perto de 1. */ potencia: number }
export const AMBIENTE: Ambiente = { aderencia: 1, arrasto: 0.012, vacuo: 0, ladeira: 0, potencia: 1 };

export interface Carro {
  x: number; z: number; rumo: number; vx: number; vy: number; giro: number;
  volante: number; /** Ângulo máximo das rodas agora. */ batente: number; marcha: number; rotacao: number; corte: number;
  litros: number; gastou: number; bateria: number; dano: number;
  /** Acelerações em g, para a câmera e a suspensão. */
  gFrente: number; gLado: number;
  usoFrente: number; usoTras: number; escorrega: number; usando: boolean; parado: number;
}
export const novoCarro = (): Carro => ({ x: 0, z: 0, rumo: 0, vx: 0, vy: 0, giro: 0, volante: 0, batente: 0.36, marcha: 1, rotacao: 0.2, corte: 0, litros: 60, gastou: 0, bateria: 1, dano: 0, gFrente: 0, gLado: 0, usoFrente: 0, usoTras: 0, escorrega: 0, usando: false, parado: 0 });

const saida = { x: 0, y: 0, uso: 0 };
/** Força de um eixo: `pedido` ao longo do carro e o que sobra (ou vem primeiro, com ajuda) de lado. */
function eixo(max: number, alfa: number, pedido: number, ajuda: boolean): typeof saida {
  const lado = -max * Math.sin(C * Math.atan(B * alfa));
  if (ajuda) {
    const livre = Math.max(0.3 * max, Math.sqrt(Math.max(0, max * max - lado * lado * 0.92)));
    saida.x = limitar(pedido, -livre, livre);
    const resto = Math.sqrt(Math.max(0, max * max - saida.x * saida.x)); saida.y = limitar(lado, -resto, resto);
  } else if (Math.abs(pedido) > max) { saida.x = Math.sign(pedido) * max * 0.82; saida.y = lado * 0.22; }
  else { saida.x = pedido; saida.y = lado * Math.sqrt(1 - (pedido / max) ** 2); }
  saida.uso = Math.hypot(saida.x, saida.y) / max;
  return saida;
}

function cambio(c: Carro, cmd: Comando, aj: Ajudas, dt: number): void {
  c.corte = Math.max(0, c.corte - dt);
  const v = Math.max(0, c.vx), giro = (m: number): number => v / MARCHAS[m - 1]!;
  let m = c.marcha;
  if (aj.cambio) { if (giro(m) > 0.97 && m < 8) m++; else if (m > 1 && giro(m - 1) < (cmd.frear > 0 ? 0.92 : 0.8)) m--; }
  else if (cmd.marcha === 1) m = Math.min(8, m + 1);
  else if (cmd.marcha === -1 && m > 1 && giro(m - 1) < 1.05) m--;
  if (m !== c.marcha) { c.corte = m > c.marcha ? 0.04 : 0.06; c.marcha = m; }
  c.rotacao = limitar(giro(c.marcha), 0.22, 1.02);
}
/** Potência disponível conforme o giro, de 0 a 1. */
const curvaDoMotor = (n: number): number => (n > 1.01 ? 0 : 1 - 0.9 * (n - 0.92) ** 2);

export function passarCarro(c: Carro, cmd: Comando, amb: Ambiente, aj: Ajudas, dt: number, pneuFrente = 1, pneuTras = 1): void {
  const massa = MASSA + c.litros * KG_POR_LITRO, v = Math.hypot(c.vx, c.vy), v2 = v * v;
  const pressao = PRESSAO * v2 * (1 - 0.35 * c.dano) * (1 - 0.12 * amb.vacuo), mu = MU * amb.aderencia;
  cambio(c, cmd, aj, dt);

  const transfere = (massa * c.gFrente * G * ALTURA) / EIXOS;
  const pesoF = Math.max(200, (massa * G * TRAS) / EIXOS - transfere + pressao * 0.46), pesoT = Math.max(200, (massa * G * FRENTE) / EIXOS + transfere + pressao * 0.54);
  const maxF = mu * pneuFrente * pesoF, maxT = mu * pneuTras * 1.12 * pesoT;

  // Volante: o batente acompanha a velocidade, para a tecla não pedir mais do que o pneu dá.
  const curvaMax = (maxF + maxT) / massa / Math.max(v2, 60), batente = Math.min(0.36, Math.atan(EIXOS * curvaMax) + PICO * 0.85);
  const roda = limitar(cmd.virar, -1, 1) * batente; c.volante = roda; c.batente = batente;

  // Pedais. A ré entra depois de meio segundo parado com o freio apertado.
  c.parado = Math.abs(c.vx) < 0.6 && cmd.frear > 0.5 && cmd.acelerar < 0.1 ? c.parado + dt : c.vx < -0.3 && cmd.frear > 0.5 ? c.parado : 0;
  const re = c.parado > 0.5, temGas = c.litros > 0;
  c.usando = cmd.impulso && c.bateria > 0 && cmd.acelerar > 0.5 && c.vx > 15 && temGas;
  const forca = c.corte > 0 || !temGas ? 0 : Math.min(maxT * (aj.tracao ? 1.02 : 0.74) * limitar(cmd.acelerar, 0, 1), ((POTENCIA * amb.potencia * curvaDoMotor(c.rotacao) + (c.usando ? 130_000 : 0)) * limitar(cmd.acelerar, 0, 1)) / Math.max(c.vx, MARCHAS[c.marcha - 1]! * 0.45, 12));
  // Pedal calibrado: no fundo ele chega ao limite do pneu em linha reta. Virando junto, passa do limite.
  const freio = re ? 0 : limitar(cmd.frear, 0, 1) * Math.min(FORCA_FREIO * massa * 0.95, (maxF + maxT) * (aj.freio ? 0.96 : 0.9)), sentido = c.vx > 0.05 ? 1 : c.vx < -0.05 ? -1 : 0;
  const motorPreso = cmd.acelerar < 0.05 && c.vx > 5 ? 900 : 0;
  // Sem ajuda, a distribuição do freio é fixa; com ajuda, segue o peso de cada eixo.
  const fatia = aj.freio ? pesoF / (pesoF + pesoT) : limitar(pesoF / (pesoF + pesoT) + 0.08, 0, 0.7);

  const vs = Math.max(Math.abs(c.vx), 3), alfaF = Math.atan2(c.vy + FRENTE * c.giro, vs) - roda * (c.vx < -0.3 ? -1 : 1), alfaT = Math.atan2(c.vy - TRAS * c.giro, vs);
  const f = eixo(maxF, alfaF, -sentido * freio * fatia, aj.freio), fx1 = f.x, fy1 = f.y; c.usoFrente = f.uso;
  const t = eixo(maxT, alfaT, (re ? -3800 : forca) - sentido * freio * (1 - fatia) - motorPreso, freio > 0 ? aj.freio : aj.tracao), fx2 = t.x, fy2 = t.y; c.usoTras = t.uso;
  c.escorrega = Math.max(Math.abs(alfaF), Math.abs(alfaT)) * Math.min(1, v / 10);

  const cd = Math.cos(roda), sd = Math.sin(roda), ar = ARRASTO * v2 * (1 - 0.3 * amb.vacuo) * (1 + 0.15 * c.dano);
  const resiste = sentido * (amb.arrasto * massa * G * (v > 1 ? 1 : v)) + Math.sign(c.vx) * ar;
  const ax = (fx1 * cd - fy1 * sd + fx2 - resiste) / massa - G * amb.ladeira, ay = (fx1 * sd + fy1 * cd + fy2) / massa;
  const antes = c.vx;
  c.vx += (ax + c.vy * c.giro) * dt; c.vy += (ay - antes * c.giro) * dt;
  if (freio > 0 && antes * c.vx < 0) c.vx = 0;
  if (re && c.vx < -6) c.vx = -6;
  if (cmd.acelerar === 0 && Math.abs(c.vx) < 0.15 && !re) c.vx = 0;
  c.giro += ((FRENTE * (fy1 * cd + fx1 * sd) - TRAS * fy2) / INERCIA) * dt;
  // Ajuda de estabilidade: puxa o giro para o que o volante pede e a aderência permite.
  const teto = (curvaMax * Math.max(v2, 60)) / Math.max(v, 4), querido = limitar((c.vx * Math.tan(roda)) / EIXOS, -teto, teto);
  c.giro += (querido - c.giro) * Math.min(1, aj.estabilidade * dt * (v > 8 ? 1 : 0));
  // Devagar, o carro segue as rodas: o modelo de forças treme abaixo de uns 8 m/s.
  const firme = limitar((Math.abs(c.vx) - 5) / 4, 0, 1);
  if (firme < 1) { const g = (c.vx * Math.tan(roda)) / EIXOS; c.giro = misturar(g, c.giro, firme); c.vy = misturar(g * TRAS, c.vy, firme); }

  c.rumo += c.giro * dt;
  const s = Math.sin(c.rumo), k = Math.cos(c.rumo);
  c.x += (c.vx * s + c.vy * k) * dt; c.z += (c.vx * k - c.vy * s) * dt;
  const filtro = Math.min(1, dt * 14);
  c.gFrente += (ax / G - c.gFrente) * filtro; c.gLado += (ay / G - c.gLado) * filtro;

  c.gastou = temGas ? limitar(cmd.acelerar, 0, 1) * curvaDoMotor(c.rotacao) + 0.03 : 0;
  c.bateria = limitar(c.bateria + (c.usando ? -dt / 12 : freio > 0 && v > 15 ? dt / 9 : dt / 90), 0, 1);
}
/** Suaviza a direção vinda de tecla: rápida devagar, contida em velocidade. */
export const girarVolante = (atual: number, alvo: number, v: number, dt: number): number => andar(atual, alvo, dt * (alvo === 0 || alvo * atual < 0 ? 7 : 5) * (1 - 0.45 * limitar(v / 90, 0, 1)));
