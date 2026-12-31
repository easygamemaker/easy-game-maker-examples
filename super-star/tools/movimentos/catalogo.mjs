/**
 * Os trechos escolhidos de cada captura. Tempos em segundos do arquivo original.
 *  chave: o instante que define o gesto (bater na bola, alcançar a bola). frente: 'viagem' ou 'quadril'.
 *  inteiro: a captura já é um ciclo fechado e entra completa.
 *  espelha: troca esquerda por direita. toques: instantes em que o pé encosta na bola, na condução.
 * As capturas ficam em tools/.cache/capturas, fora do Git: a licença proíbe redistribuir os originais.
 */
const R = 'rohr/', M = 'mixamo/';
export const CATALOGO = [
  { nome: 'chuteForte', de: R + '09_Power_Kick', trecho: [1.55, 3.5], chave: 2.6, frente: 'viagem', espelha: true },
  { nome: 'chuteColocado', de: R + '08_Side_Foot_Kick', trecho: [0.75, 2.4], chave: 1.42, frente: 'viagem' },
  { nome: 'penalti1', de: R + '10_Penalty_Kick_01', trecho: [5.3, 7.5], chave: 6.52, frente: 'viagem' },
  { nome: 'penalti2', de: R + '11_Penalty_Kick_02', trecho: [3.7, 5.9], chave: 4.93, frente: 'viagem' },
  { nome: 'conducaoCurta', de: R + '03_Dribble_03', trecho: [0.95, 3.1], chave: 2.67, frente: 'viagem', toques: [[1.25, 1], [1.68, 0], [2.24, 1], [2.68, 0]] },
  { nome: 'defesaAlta', de: R + '15_Goalkeeper_Save_01', trecho: [4.55, 6.4], chave: 5.14, frente: 'quadril' },
  { nome: 'defesaLado', de: R + '16_Goalkeeper_Save_02', trecho: [2.8, 4.2], chave: 3.42, frente: 'quadril' },
  { nome: 'defesaBaixa', de: R + '17_Goalkeeper_Save_03', trecho: [5.9, 8.8], chave: 7.1, frente: 'quadril' },
  { nome: 'bote', de: R + '18_Defending_01', trecho: [4.2, 5.9], chave: 4.78, frente: 'quadril' },
  { nome: 'carrinho', de: M + 'soccer tackle (2)', trecho: [0, 1.75], chave: 0.6, frente: 'viagem' },
  { nome: 'atropelado', de: M + 'soccer tackle', trecho: [0, 2.7], chave: 0.6, frente: 'viagem' },
  { nome: 'derrubado', de: M + 'soccer tackle (3)', trecho: [0, 2.28], chave: 0.36, frente: 'quadril' },
  { nome: 'mergulhoE', de: M + 'goalkeeper diving save', trecho: [0.2, 3.15], chave: 1.12, frente: 'quadril' },
  { nome: 'mergulhoD', de: M + 'goalkeeper diving save (2)', trecho: [0.2, 3.18], chave: 1.05, frente: 'quadril' },
  { nome: 'mergulhoBaixo', de: M + 'goalkeeper body block (3)', trecho: [0.1, 3.38], chave: 1.0, frente: 'quadril' },
  { nome: 'chuteCorrendo', de: M + 'strike foward jog', trecho: [0, 1.25], chave: 0.43, frente: 'viagem' },
  { nome: 'trote', de: M + 'jog forward', ciclo: true, inteiro: true },
  { nome: 'lateral', de: M + 'throw in', trecho: [0.55, 2.4], chave: 1.52, frente: 'viagem' },
  { nome: 'cabeceio', de: M + 'header soccerball', trecho: [0.1, 1.5], chave: 0.55, frente: 'quadril' },
  { nome: 'agarra', de: M + 'goalkeeper catch (4)', trecho: [0.1, 1.7], chave: 0.72, frente: 'quadril' },
  { nome: 'encaixa', de: M + 'goalkeeper scoop', trecho: [0.3, 1.9], chave: 0.85, frente: 'quadril' },
  { nome: 'arremessa', de: M + 'goalkeeper overhand throw', trecho: [0.75, 2.2], chave: 1.45, frente: 'viagem' },
  { nome: 'festa1', de: R + '12_Goal_Celebration_01', trecho: [0.15, 3.2], frente: 'quadril' },
  { nome: 'festa2', de: R + '13_Goal_Celebration_02', trecho: [0.15, 3.3], frente: 'quadril' },
  { nome: 'festa3', de: R + '14_Goal_Celebration_03', trecho: [0.15, 2.3], frente: 'viagem' },
  { nome: 'cartao', de: R + '20_Yellow_Card', trecho: [0.15, 2.7], frente: 'quadril', parado: true },
  { nome: 'goleiroParado', de: M + 'goalkeeper idle', ciclo: true, inteiro: true, frente: 'quadril', parado: true },
  { nome: 'trotaTras', de: M + 'jog backward', ciclo: true, inteiro: true, frente: 'quadril' },
  { nome: 'trotaE', de: M + 'jog strafe left', ciclo: true, inteiro: true, frente: 'quadril' },
  { nome: 'trotaD', de: M + 'jog strafe right', ciclo: true, inteiro: true, frente: 'quadril' },
];
/** Corridas da CMU, de uso livre, já convertidas para o Street Basketball no mesmo formato. */
export const PRONTOS = { arquivo: 'tools/.cache/basquete.bin', nomes: ['parado', 'guarda', 'correr', 'disparar'] };
