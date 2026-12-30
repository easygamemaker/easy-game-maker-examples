import { Group, Sprite } from 'easy-game-maker';
import type { Game } from '../game';
import { resultWord } from '../save';
import { VIEW } from '../sim/tuning';
import { Button } from './Ui';

const STAR = { y: 196, gap: 124, h: 100, first: 0.7, each: 0.4 } as const;

const BUTTON_GAP = 170;

/** The end of a stage: a picture of who won, a word, the stars and where to go. */
export class ResultPanel extends Group {
  private readonly picture: Sprite;
  private readonly word: Sprite;
  private readonly stars: readonly Sprite[];
  private readonly buttons: readonly Button[];
  private won = false;
  private earned = 0;
  private rung = 0;
  private age = -1;

  constructor(private readonly game: Game, acts: { home: () => void; again: () => void; next: () => void }) {
    super();
    const { ui, art } = game;
    this.picture = new Sprite({ texture: art.won, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    this.add(this.picture);
    this.word = ui.add(this, 'muitobem', VIEW.w / 2, 78, 105);
    this.stars = [-1, 0, 1].map((i) => ui.add(this, 'estrela', VIEW.w / 2 + i * STAR.gap, STAR.y + Math.abs(i) * 14, STAR.h));
    this.buttons = [
      new Button(ui, this, 'casa', 470, 640, 108, acts.home), new Button(ui, this, 'repetir', 640, 640, 108, acts.again), new Button(ui, this, 'proxima', 810, 640, 108, acts.next),
    ];
    this.visible = false;
  }

  open(won: boolean, stars: number): void {
    this.won = won;
    this.earned = won ? stars : 0;
    this.rung = 0;
    this.age = 0;
    this.visible = true;
    this.picture.texture = won ? this.game.art.won : this.game.art.lost;
    this.game.ui.set(this.word, won ? resultWord(stars) : 'venceram', won ? 108 : 105);
    this.buttons[2]!.visible = won;
    const from = VIEW.w / 2 - (won ? BUTTON_GAP : BUTTON_GAP / 2);
    this.buttons.forEach((b, i) => b.slide(from + i * BUTTON_GAP));
  }

  close(): void { this.visible = false; this.age = -1; }

  press(x: number, y: number): void {
    if (this.age < 0.6) return;
    const b = this.buttons.find((one) => one.hit(x, y));
    if (b) { this.game.sounds.play('ui_ok'); b.act(); }
  }

  hover(x: number, y: number): void { for (const b of this.buttons) b.hover(x, y); }

  update(dt: number): void {
    if (this.age < 0) return;
    this.age += dt;
    this.alpha = Math.min(1, this.age / 0.35);
    this.picture.scaleX = this.picture.scaleY = 1.06 - 0.06 * (1 - Math.exp(-this.age * 1.5));
    const pop = Math.min(1, this.age / 0.3);
    this.word.scaleX = this.word.scaleY = pop + Math.exp(-this.age * 5) * Math.sin(this.age * 18) * 0.25;
    this.stars.forEach((s, i) => {
      const since = this.age - STAR.first - i * STAR.each;
      const has = i < this.earned;
      s.visible = this.won;
      s.alpha = has && since > 0 ? 1 : 0.45;
      s.tint = has && since > 0 ? [1, 1, 1, 1] : [0.18, 0.2, 0.32, 1];
      s.scaleX = s.scaleY = has && since > 0 ? 1 + Math.exp(-since * 7) * 0.9 : 0.86;
      if (has && since > 0 && this.rung === i) { this.rung++; this.game.sounds.play('estrela'); }
    });
    for (const b of this.buttons) b.update(dt);
  }
}
