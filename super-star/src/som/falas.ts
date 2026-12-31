/** O texto de cada fala do narrador. A palavra entre colchetes é o tom pedido ao gravar; a ferramenta grava um arquivo por fala. */
import { TIMES } from '../dados/times.ts';

const NUMEROS = ['um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze'];
export const FALAS = {
  inicio: ['[excited] Apita o árbitro! A bola está rolando!', '[excited] Começa o jogo! Vamos juntos até o apito final!'],
  chuva: ['A chuva cai forte, e o gramado está pesado. A bola vai correr mais.'],
  noite: ['Noite de futebol, refletores acesos e arquibancada cheia!'],
  volta: ['[excited] Recomeça a partida! Tudo pode acontecer.', 'Bola rolando de novo!'],
  toca: ['Toca com calma, sem pressa nenhuma.', 'Vai trabalhando a bola, procurando espaço.', 'Boa troca de passes.', 'Gira o jogo de um lado para o outro.', 'Toque de primeira, bonito de ver.'],
  avanca: ['[excited] Olha o avanço! Chegou perto da área!', '[excited] Acelera a jogada, a defesa está recuando!', '[excited] Vem chegando com perigo!', '[excited] Tem espaço para avançar!'],
  contra: ['[excited] Roubou e saiu em velocidade! Olha o contra-ataque!', '[excited] É contra-ataque, a defesa está aberta!'],
  desarme: ['Bem na marcação, roubou a bola!', 'Desarme limpo, na bola!', 'Perdeu a bola no meio do caminho.'],
  chute: ['[excited] Bateu!', '[excited] Arriscou para o gol!', '[excited] Soltou a bomba!'],
  defesa: ['[excited] Defendeu o goleiro! Que defesa!', '[excited] Espalma o goleiro! Salvou o time!', '[excited] Está lá o goleiro, bem colocado!', '[excited] Voou e buscou! Sensacional!'],
  trave: ['[shouting] Na trave! Que susto!', '[shouting] Explode na trave! Quase!'],
  fora: ['Para fora! Passou perto.', 'Mandou longe do gol.', 'Subiu demais, sem perigo.', '[excited] Tirou tinta da trave!'],
  gol: ['[shouting] Goooooooooool!', '[shouting] É gol! Goooooooool!', '[shouting] Balançou a rede! Gooooooool!', '[shouting] Gol, gol, goooooooool!'],
  abre: ['[excited] Está aberto o placar!', '[excited] Saiu o primeiro da partida!'],
  empata: ['[excited] Tudo igual no placar! O jogo pegou fogo!', '[excited] Empatou! Começa tudo de novo!'],
  vira: ['[shouting] Virou o jogo! Que virada!'],
  amplia: ['[excited] Aumenta a vantagem! Está ficando fácil.', '[excited] Mais um! Agora a diferença é maior.'],
  desconta: ['[excited] Diminuiu! O jogo está vivo outra vez!'],
  frente: ['[excited] Está na frente de novo!'],
  contraGol: ['Que azar! Foi gol contra.'],
  golFim: ['[shouting] No fim do jogo! Inacreditável!'],
  golFalta: ['[excited] Que cobrança de falta! Uma pintura!'],
  denovo: ['Vamos ver de novo.', 'Olha só como foi o lance.', 'Repare no detalhe.'],
  falta: ['Falta marcada.', 'Chegou atrasado, é falta.', 'O árbitro viu e marcou a falta.', 'Parou a jogada com falta.'],
  perigo: ['[excited] Falta perigosa! Dá para bater direto.', '[excited] É de frente para o gol. Olha a chance!'],
  penalti: ['[shouting] Pênalti! O árbitro apontou para a marca!', '[shouting] É pênalti! Não tem conversa!'],
  marca: ['Bola na marca. É o batedor contra o goleiro.'],
  amarelo: ['Cartão amarelo. Agora precisa tomar cuidado.', 'O árbitro mostra o amarelo.'],
  vermelho: ['[excited] Cartão vermelho! Está expulso!', '[excited] É vermelho! O time fica com um a menos.'],
  simula: ['Tentou enganar o árbitro e não colou.'],
  vantagem: ['O árbitro mandou seguir, deu a vantagem.'],
  impedido: ['Impedimento. Saiu antes da hora.', 'A bandeira subiu: impedido.'],
  escanteio: ['Escanteio. Todo mundo na área!', 'É escanteio, boa chance pelo alto.'],
  lateral: ['Bola pela lateral.', 'Saiu, é lateral.'],
  meta: ['Tiro de meta.', 'O goleiro ajeita e vai repor.'],
  papo: ['Jogo muito disputado no meio-campo.', 'A torcida não para de cantar.', 'Os dois times se estudam bastante.', 'O ritmo é forte, ninguém quer ceder espaço.', 'Falta caprichar no último passe.', 'A marcação está bem apertada.', 'Que ambiente no estádio hoje!', 'O técnico pede calma na beira do campo.', 'Tem que ter paciência para achar o espaço.', 'Qualquer erro pode custar caro.'],
  zero: ['Ninguém abriu o placar ainda. Jogo amarrado.', 'Zero a zero, muito equilíbrio até aqui.'],
  igual: ['Placar igual, qualquer detalhe decide.'],
  folga: ['A vantagem é boa, dá para administrar.'],
  curto: ['Só um gol de diferença. Nada está decidido.'],
  reta: ['[excited] Estamos na reta final da partida!', '[excited] O tempo está acabando!'],
  intervalo: ['Fim do primeiro tempo. Hora de respirar.', 'O árbitro apita, é intervalo.'],
  prorroga: ['[excited] Terminou empatado! Vamos para a prorrogação!'],
  decisao: ['[excited] Vai ser decidido nos pênaltis! Haja coração!'],
  perdeu: ['[shouting] Perdeu! Não entrou!', '[shouting] Desperdiçou a cobrança!'],
  converte: ['[excited] Bola na rede! Cobrança perfeita!', '[excited] Bateu com categoria!'],
  fim: ['[excited] Fim de jogo! Vitória garantida!', '[excited] Acabou! Apita o árbitro pela última vez!'],
  fimIgual: ['Fim de jogo, e ninguém saiu vencedor.'],
  goleada: ['[excited] Fim de jogo, e foi goleada! Que atuação!'],
  campeao: ['[shouting] Acabou a disputa! Que emoção, que vitória!'],
  camisa: NUMEROS.map((n) => `[excited] Foi do camisa ${n}!`),
} as const;
export type Assunto = keyof typeof FALAS;
export const nomeDaFala = (a: Assunto, i: number): string => `${a}-${i + 1}`;
export const doTime = (id: string): string => `time-${id}`;
const DA = new Set(['Espanha', 'França', 'Argentina', 'Inglaterra', 'Alemanha', 'Holanda', 'Bélgica', 'Croácia', 'Colômbia', 'Noruega', 'Suíça', 'Áustria', 'Turquia', 'Suécia', 'Coreia do Sul', 'Costa do Marfim', 'Argélia', 'Austrália', 'Escócia', 'Tchéquia', 'Bósnia e Herzegovina', 'Tunísia', 'Arábia Saudita', 'África do Sul', 'Jordânia', 'Nova Zelândia']), DE = new Set(['Portugal', 'Gana', 'Cabo Verde', 'Curaçao']);
/** Só os países pedem artigo próprio: clube é sempre "do". */
export const golDo = (nome: string): string => (nome === 'Estados Unidos' ? 'dos' : DA.has(nome) ? 'da' : DE.has(nome) ? 'de' : 'do') + ` ${nome.replace('RD do ', '').replace('-', ' ')}`;
/** Todas as falas, com o nome do arquivo de cada uma. */
export const TODAS: readonly { id: string; texto: string }[] = [...(Object.keys(FALAS) as Assunto[]).flatMap((a) => FALAS[a].map((texto, i) => ({ id: nomeDaFala(a, i), texto: texto as string }))), ...TIMES.map((t) => ({ id: doTime(t.id), texto: `[excited] Gol ${golDo(t.nome)}!` }))];
