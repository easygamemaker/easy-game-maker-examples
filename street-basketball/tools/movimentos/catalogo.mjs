/**
 * Os trechos escolhidos de cada captura. Tempos em segundos do arquivo original.
 *  ciclo: [mínimo, máximo] de duração; o conversor acha o melhor encaixe dentro do trecho.
 *  chave: o instante que define a frente do gesto (soltar a bola, tocar o aro).
 *  ergue: quanto a cabeça levanta em relação à captura; baixa: quanto o braço do drible perde de amplitude;
 *  cai: segundos até o corpo começar a cair (queda livre no lugar do salto exagerado da captura).
 *  frente: 'viagem' (direção do deslocamento) ou 'quadril' (para onde o corpo aponta em `chave`).
 */
const P = 'pacote/', C = 'cmu/';
export const CATALOGO = [
  { nome: 'parado', de: P + '12_Defensive_Stance', trecho: [0.3, 3.6], ciclo: [1.6, 3], parado: true },
  { nome: 'guarda', de: P + '13_Defense_And_Block', trecho: [0.08, 2.2], ciclo: [1.0, 2.0], parado: true },
  { nome: 'trote', de: C + '16_35', trecho: [0.02, 9], ciclo: [0.55, 0.95] },
  { nome: 'correr', de: C + '09_01', trecho: [0.02, 9], ciclo: [0.68, 0.78] },
  { nome: 'disparar', de: C + '102_10', trecho: [0.02, 9], ciclo: [0.6, 0.72] },
  { nome: 'lado', de: C + '102_27', trecho: [0.35, 1.45], ciclo: [0.4, 0.85] },
  { nome: 'recuo', de: C + '06_06', trecho: [1.0, 2.6], ciclo: [0.95, 1.15] },
  { nome: 'dribleParado', de: P + '01_Stationary_Dribble', trecho: [14.1, 18.1], ciclo: [0.8, 1.15], parado: true, bola: 'D', ergue: 0.6, baixa: 0.55 },
  { nome: 'dribleAndar', de: C + '06_02', trecho: [3.2, 4.7], ciclo: [0.85, 1.05], bola: 'D', ergue: 0.6 },
  { nome: 'dribleLado', de: C + '06_08', trecho: [1.9, 3.0], ciclo: [0.6, 0.8], bola: 'D', ergue: 0.6 },
  { nome: 'dribleCorrer', de: C + '102_30', trecho: [0.5, 1.3], ciclo: [0.48, 0.6], bola: 'D', ergue: 0.6 },
  { nome: 'dribleDisparar', de: C + '102_06', trecho: [0.0, 0.9], ciclo: [0.55, 0.65], bola: 'D', ergue: 0.6 },

  { nome: 'arremesso', de: P + '18_Mid_Range_Jump_Shot', trecho: [5.5, 7.1], chave: 6.36, frente: 'quadril' },
  { nome: 'arremessoLonge', de: P + '22_Three_Point_Shot', trecho: [4.45, 6.0], chave: 5.2, frente: 'quadril' },
  { nome: 'bandeja', de: P + '16_Layup', trecho: [4.2, 6.0], chave: 5.25, frente: 'viagem' },
  { nome: 'enterrada1', de: P + '19_Slam_Dunk_01', trecho: [1.7, 3.6], chave: 2.62, frente: 'viagem' },
  { nome: 'enterrada2', de: P + '20_Slam_Dunk_02', trecho: [1.15, 2.95], chave: 2.05, frente: 'viagem' },
  { nome: 'ponte', de: C + '124_06', trecho: [2.35, 4.3], chave: 3.45, frente: 'viagem' },
  { nome: 'voadora', de: P + '16_Layup', trecho: [4.2, 6.0], chave: 5.25, frente: 'viagem', espelha: true },
  { nome: 'toco1', de: P + '14_Shot_Block_01', trecho: [1.75, 3.0], chave: 2.28, frente: 'quadril' },
  { nome: 'toco2', de: P + '15_Shot_Block_02', trecho: [0.85, 2.2], chave: 1.32, frente: 'quadril' },
  { nome: 'passe', de: P + '08_Chest_Pass_01', trecho: [5.15, 6.3], chave: 5.55, frente: 'quadril' },
  { nome: 'passeCorrendo', de: P + '09_Chest_Pass_02', trecho: [2.85, 3.88], chave: 3.27, frente: 'quadril' },
  { nome: 'passeCostas', de: P + '10_Behind_The_Back_Pass', trecho: [5.3, 6.8], chave: 5.75, frente: 'viagem' },
  { nome: 'giro', de: C + '102_15', trecho: [0.05, 1.45], chave: 1.35, frente: 'viagem' },
  { nome: 'finta', de: C + '102_18', trecho: [0.3, 1.5], chave: 1.4, frente: 'viagem' },
  { nome: 'arranque', de: C + '102_30', trecho: [0.2, 1.3], chave: 1.25, frente: 'viagem' },
  { nome: 'roubo', de: P + '12_Defensive_Stance', trecho: [17.3, 18.4], chave: 17.8, frente: 'quadril' },
  { nome: 'queda', de: 'meshy/cair', trecho: [0.1, 1.3], chave: 0.12, frente: 'quadril', cai: 0.2 },
  { nome: 'levantar', de: 'meshy/levantar', trecho: [4.35, 6.0], chave: 5.95, frente: 'quadril', ritmo: 1.5 },
  { nome: 'vibrar', de: 'meshy/vibrar', trecho: [0.25, 3.1], chave: 0.3, frente: 'quadril' },
  { nome: 'soco', de: 'meshy/soco', trecho: [0, 1.45], chave: 0.05, frente: 'quadril' },
];
