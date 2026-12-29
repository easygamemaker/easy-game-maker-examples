/** As três quadras e a troca entre elas. */
import type { FilmLook, Game } from 'easy-game-maker/3d';
import { lights } from 'easy-game-maker/3d';
import type { Cenario, Opcoes } from './arena.ts';
import { desmontar } from './memoria.ts';
import { criarMorro } from './morro.ts';
import { criarOrla } from './orla.ts';
import { criarViaduto } from './viaduto.ts';
import { criarGrade } from './quadra.ts';
import type { QuadraId } from '../jogo/equipes.ts';

const CRIAR: Readonly<Record<QuadraId, (o: Opcoes) => Cenario>> = { morro: criarMorro, orla: criarOrla, viaduto: criarViaduto };

export class Quadras {
  cenario: Cenario | null = null;
  id: QuadraId | null = null;
  private readonly ceu: ReturnType<typeof lights.sky>;
  constructor(private readonly game: Game, private readonly opcoes: Opcoes) {
    this.ceu = lights.sky(game.engine, { target: [0, 0, -2], area: 19, mapSize: opcoes.modesta ? 1536 : 2048 });
  }
  /** Tira a quadra atual da memória e ergue a pedida. */
  ir(id: QuadraId, look: FilmLook): void {
    if (this.id === id) return;
    if (this.cenario) desmontar(this.cenario.grupo);
    const c = CRIAR[id](this.opcoes);
    if (c.grade) c.grupo.add(criarGrade(4, c.grade));
    this.game.add(c.grupo); this.ceu.set(c.ceu); look.set(c.look);
    this.cenario = c; this.id = id;
  }
}
