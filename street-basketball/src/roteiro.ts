/** A ordem das telas: do início à taça. Não conhece a cena, só pede a partida ao palco. */
import { abrir, confronto, guardar, novoCampeonato, registrar, type Campeonato, type Guarda, type Placar } from './jogo/campeonato.ts';
import { rival, type DuplaId, type QuadraId } from './jogo/equipes.ts';
import type { Linha, Telas } from './telas.ts';

export interface Escalacao { quadra: QuadraId; minha: DuplaId; deles: DuplaId; nivel: number; rivais: boolean; relogio: boolean }
export interface Palco {
  montar(e: Escalacao): Promise<void>;
  comecar(): void;
  /** Congela ou retoma a partida e o som. */
  pausar(sim: boolean): void;
  /** Encerra a partida e silencia a quadra. */
  sair(): void;
  mudo(sim: boolean): void;
}

export class Roteiro {
  camp: Campeonato | null;
  private modo: 'campeonato' | 'treino' = 'campeonato';
  private jogo: Escalacao | null = null;
  private pedido = 0;

  constructor(private readonly palco: Palco, private readonly telas: Telas, private readonly guarda: Guarda) {
    this.camp = abrir(guarda);
    telas.ao('ir-campeonato', () => { this.modo = 'campeonato'; if (this.camp && !this.camp.campeao) this.proximo(); else telas.escolher(false); });
    telas.ao('ir-treino', () => { this.modo = 'treino'; telas.escolher(true); });
    telas.ao('zerar', () => { this.salvar(null); this.modo = 'campeonato'; telas.escolher(false); });
    telas.ao('escolhi', () => this.escolheu());
    telas.ao('jogar', () => this.jogar());
    telas.aoVoltar(() => this.inicio());
    telas.ao('pausar', () => this.pausar()); telas.ao('continuar', () => this.continuar());
    telas.ao('refazer', () => { palco.pausar(false); this.jogar(); });
    telas.ao('sair', () => { palco.pausar(false); this.inicio(); });
    telas.chave('mudo', true, (som) => palco.mudo(!som));
    telas.ao('fim-sair', () => this.inicio()); telas.ao('taca-sair', () => this.inicio());
    telas.ao('seguir', () => this.seguir());
  }

  inicio(): void { this.pedido++; this.palco.sair(); this.telas.inicio(this.camp, this.camp && confronto(this.camp)); }
  pausar(): void { if (this.telas.atual !== 'jogo') return; this.palco.pausar(true); this.telas.abrir('pausa'); }
  continuar(): void { if (this.telas.atual !== 'pausa') return; this.telas.abrir('jogo'); this.palco.pausar(false); }
  /** Tecla Esc: pausa, volta ao jogo ou retorna ao início. */
  escapar(): void {
    const f = this.telas.atual;
    if (f === 'jogo') this.pausar(); else if (f === 'pausa') this.continuar(); else if (f !== 'inicio') this.inicio();
  }

  terminou(placar: Placar, linhas: readonly Linha[]): void {
    const venceu = placar[0] > placar[1];
    if (this.modo === 'treino' || !this.camp) {
      this.telas.resultado(!this.jogo?.rivais ? 'Fim do treino' : venceu ? 'Vitória' : placar[0] === placar[1] ? 'Empate' : 'Derrota', placar, linhas, 'Jogar de novo');
      return;
    }
    this.salvar(registrar(this.camp, placar));
    this.telas.resultado(venceu ? 'Vitória' : 'Derrota', placar, linhas, !venceu ? 'Tentar de novo' : this.camp.campeao ? 'Receber a taça' : 'Próximo jogo');
  }

  private salvar(c: Campeonato | null): void { this.camp = c; guardar(this.guarda, c); }
  private escolheu(): void {
    const e = this.telas.escolha;
    if (this.modo === 'campeonato') { this.salvar(novoCampeonato(e.dupla, e.nivel)); this.proximo(); return; }
    this.enfrentar({ quadra: e.quadra, minha: e.dupla, deles: rival(e.dupla, e.quadra), nivel: e.nivel, rivais: e.rivais, relogio: e.relogio });
  }
  private proximo(): void {
    const j = this.camp && confronto(this.camp);
    if (!j) { this.inicio(); return; }
    this.enfrentar({ ...j, rivais: true, relogio: true });
  }
  private enfrentar(e: Escalacao): void {
    const meu = ++this.pedido;
    this.jogo = e; this.palco.sair();
    this.telas.confronto(e, this.modo === 'campeonato' ? this.camp : null);
    this.palco.montar(e).then(() => { if (meu === this.pedido) this.telas.pronto(true); }, (x: unknown) => { if (meu === this.pedido) this.telas.falha(`Não foi possível carregar a partida: ${x instanceof Error ? x.message : String(x)}`); });
  }
  private jogar(): void { this.telas.abrir('jogo'); this.palco.comecar(); }
  private seguir(): void {
    if (this.modo === 'treino') { this.jogar(); return; }
    if (this.camp?.campeao) { this.palco.sair(); this.telas.taca(this.camp); return; }
    this.proximo();
  }
}
