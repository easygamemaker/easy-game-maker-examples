/** O que o engenheiro diz no rádio. Os nomes são os dos arquivos em public/som/radio; `tools/radio.mjs` grava a partir daqui. */
export const FALAS = {
  // Dentro do box
  marca: 'Olha a marca. Freia na marca!', segura: 'Segura... segura...', vai: 'Vai, vai, vai!',
  // Perigo e punição
  asa1: 'Asa quebrada. Para no box, para no box!', asa2: 'Perdemos a asa da frente. Volta para o box.', batida1: 'Você está bem? Confere o carro.', batida2: 'Cuidado! Assim a asa não aguenta.',
  punicao: 'Punição de cinco segundos. Fica dentro da pista.', excesso: 'Rápido demais nos boxes. Vem punição.', queimou: 'Queimou a largada. São cinco segundos de punição.', critica: 'A gasolina está acabando. Tira o pé nas retas.',
  liso: 'Você está de pneu liso na água. Segura o carro!',
  // Chamada
  chama: 'Box nesta volta, box nesta volta!', chama2: 'Entra agora. Box, box, box!', chama3: 'Traz o carro para o box nesta volta.', repete: 'Box, box! É agora. Confirma a parada.',
  macio: 'Pneu macio está pronto.', medio: 'Pneu médio está pronto.', duro: 'Pneu duro está pronto.', inter: 'Pneu intermediário está pronto.', chuva: 'Pneu de chuva está pronto.',
  confirma1: 'Entendido. A equipe está pronta.', confirma2: 'Certo, já estamos montando tudo.', fica: 'Entendido, você fica na pista.',
  // Aviso com antecedência
  plano2: 'Planeja o box para o fim da volta dois.', plano3: 'Planeja o box para o fim da volta três.', plano4: 'Planeja o box para o fim da volta quatro.', plano5: 'Planeja o box para o fim da volta cinco.',
  plano6: 'Planeja o box para o fim da volta seis.', plano7: 'Planeja o box para o fim da volta sete.', plano8: 'Planeja o box para o fim da volta oito.', plano9: 'Planeja o box para o fim da volta nove.',
  gas1: 'Você só tem gasolina para mais uma volta.', gas2: 'Você tem gasolina para duas voltas.', gasOk: 'Combustível certo até a bandeirada.',
  pneu1: 'Os pneus estão caindo. Cuidado nas freadas.', pneuFrente: 'Os pneus da frente estão no fim.', pneuTras: 'Os pneus de trás estão no fim.',
  chove2: 'A chuva chega em umas duas voltas.', choveInter: 'Chuva em uma volta. Vamos de intermediário.', choveForte: 'Chuva forte em uma volta. Vamos de pneu de chuva.',
  pinga1: 'Começou a chover. Muito cuidado.', pinga2: 'Pingos na pista. Freia mais cedo.', aperta: 'A chuva apertou. A pista está encharcada.', parou: 'Parou de chover. A pista vai secar.',
  seca1: 'A pista está secando. Pensa no pneu liso.', seca2: 'Já tem um trilho seco. O pneu liso vai voltar.',
  // Corrida
  boa: 'Bela parada! Acelera tudo.', lenta: 'A parada foi lenta. Vamos buscar na pista.', frios: 'De volta à pista. Pneus frios, cuidado.',
  firme: 'Pista seca e tempo firme. Boa corrida!', fechado: 'Céu fechado hoje. Fica de olho na chuva.', molhada: 'Pista molhada. Calma na primeira curva.',
  largou1: 'Boa largada! Mantém a calma.', largou2: 'Perdemos posições. Temos a corrida toda.',
  colado1: 'Carro colado atrás. Defende por dentro.', colado2: 'Tem carro na sua traseira.', ataque1: 'Você está mais rápido que ele. Ataca!', ataque2: 'Usa o impulso na reta.',
  passou1: 'Boa ultrapassagem!', passou2: 'Passou! Muito bem.', perdeu: 'Ele passou. Não perde o contato.', lidera1: 'Estamos em primeiro! Agora é cabeça fria.', lidera2: 'Você lidera a corrida. Cuida dos pneus.', podio: 'Você está entre os três. Continua assim.',
  limite1: 'Atenção aos limites da pista.', limite2: 'Mais uma e vem punição. Fica dentro.', param: 'Os da frente estão parando. Acelera agora!', ritmo: 'Bom ritmo. Continua assim.', metade: 'Metade da corrida. Tudo sob controle.',
  melhor1: 'Volta mais rápida da corrida!', melhor2: 'Que volta! É a melhor até agora.', ultima1: 'Última volta. Dá tudo agora!', ultima2: 'Última volta. Traz o carro para casa.',
  vitoria: 'Vitória! Que corrida, parabéns!', top3: 'Pódio! Excelente trabalho.', acabou: 'Bandeirada. Bom trabalho hoje.',
} as const;
export type Fala = keyof typeof FALAS;
export type Prioridade = 0 | 1 | 2 | 3 | 5;
const GRUPOS: readonly (readonly [Prioridade, readonly Fala[]])[] = [
  [0, ['marca', 'segura', 'vai']],
  [1, ['asa1', 'asa2', 'punicao', 'excesso', 'queimou', 'critica', 'liso']],
  [2, ['chama', 'chama2', 'chama3', 'repete', 'macio', 'medio', 'duro', 'inter', 'chuva', 'confirma1', 'confirma2', 'fica', 'boa', 'lenta', 'vitoria', 'top3', 'acabou']],
  [3, ['plano2', 'plano3', 'plano4', 'plano5', 'plano6', 'plano7', 'plano8', 'plano9', 'gas1', 'gas2', 'pneu1', 'pneuFrente', 'pneuTras', 'chove2', 'choveInter', 'choveForte', 'pinga1', 'pinga2', 'aperta', 'parou', 'seca1', 'seca2', 'limite2']],
];
const PRIORIDADES = new Map<Fala, Prioridade>(GRUPOS.flatMap(([p, l]) => l.map((f) => [f, p] as const)));
export const prioridade = (f: Fala): Prioridade => PRIORIDADES.get(f) ?? 5;
export type Radio = 'completo' | 'essencial' | 'desligado';
/** Silêncio entre falas comuns, e quanto tempo cada prioridade espera antes de perder o sentido. */
const SILENCIO = 8, VALE: Readonly<Record<Prioridade, number>> = { 0: 3, 1: 6, 2: 9, 3: 16, 5: 6 };
interface Espera { readonly fala: Fala; readonly em: number; readonly p: Prioridade }
/** Fila do rádio: uma fala por vez, a mais urgente primeiro. A de dentro do box corta tudo e descarta o que esperava. */
export class Fila {
  modo: Radio = 'completo'; private espera: Espera[] = []; private livreEm = 0; private agora = 0; private noAr: Prioridade = 5;
  dizer(fala: Fala, depois = 0): void {
    const p = prioridade(fala); if (this.modo === 'desligado' || (this.modo === 'essencial' && p > 3)) return;
    if (p === 0) { this.espera = []; this.livreEm = 0; } else if (p === 1 && this.noAr > 1) this.livreEm = Math.min(this.livreEm, this.agora);
    if (this.espera.some((x) => x.fala === fala)) return;
    this.espera.push({ fala, em: this.agora + depois, p });
  }
  limpar(): void { this.espera = []; this.livreEm = 0; }
  /** Devolve a fala que começa agora, se houver. `dura` diz quantos segundos cada uma leva. */
  passar(dt: number, dura: (f: Fala) => number): Fala | null {
    this.agora += dt; if (!this.espera.length) return null;
    this.espera = this.espera.filter((x) => this.agora - x.em < VALE[x.p] + (x.p === 3 ? 0 : 0.01));
    let k = -1; this.espera.forEach((x, i) => { if (this.agora >= x.em && this.agora >= this.livreEm + (x.p >= 3 ? SILENCIO : 0) && (k < 0 || x.p < this.espera[k]!.p)) k = i; });
    if (k < 0) return null; const [x] = this.espera.splice(k, 1); this.livreEm = this.agora + dura(x!.fala) + 0.15; this.noAr = x!.p; return x!.fala;
  }
}
