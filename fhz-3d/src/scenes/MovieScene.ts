import { Scene, type SceneParams } from 'easy-game-maker';
import type { Game } from '../game';
import { playFilm } from '../view/player';

export type FilmName = 'abertura' | 'antidoto' | 'final';

/** Where each film leads. */
const AFTER: Readonly<Record<FilmName, (game: Game) => void>> = {
  abertura: (game) => { game.keep({ ...game.save, seen: true }); game.enter(0); },
  antidoto: (game) => game.go('dive'),
  final: (game) => game.go('ending'),
};

/** A film that fills the screen: the opening, the way to the factory and the end. */
export class MovieScene extends Scene {
  private stop: (() => void) | null = null;

  override onCreate(params?: SceneParams): void {
    const { game, film } = params as unknown as { game: Game; film: FilmName };
    game.sounds.silence();
    this.stop = playFilm(`video/${film}.mp4`, game.save.muted, () => AFTER[film](game));
  }

  override onDestroy(): void { this.stop?.(); }
}
