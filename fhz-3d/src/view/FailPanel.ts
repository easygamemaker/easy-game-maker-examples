import { Group, RectShape, Sprite, type Texture } from 'easy-game-maker';
import type { Game } from '../game';
import type { Why } from '../sim/dive';
import { VIEW } from '../sim/tuning';
import { Button } from './Ui';
import { label, type Label } from './words';

const REASON: Readonly<Record<Why, string>> = {
  zombies: 'Os zumbis do canhão derrubaram a laranja.',
  crash: 'A folha não abriu a tempo.',
  missed: 'A laranja caiu longe do botão.',
};

/** The end of a lost fall: what went wrong and a new chance. */
export class FailPanel extends Group {
  private readonly reason: Label;
  private readonly buttons: readonly Button[];
  private age = -1;

  constructor(private readonly game: Game, picture: Texture, acts: { again: () => void; home: () => void }) {
    super();
    this.add(new Sprite({ texture: picture, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h }));
    const plate = new RectShape({ x: VIEW.w / 2, y: 112, width: VIEW.w, height: 170, fill: '#1a0a04' });
    plate.alpha = 0.6;
    this.add(plate);
    label(this, VIEW.w / 2, 86, 72, 'Você fracassou!');
    this.reason = label(this, VIEW.w / 2, 156, 30);
    this.buttons = [new Button(game.ui, this, 'repetir', 560, 600, 124, acts.again), new Button(game.ui, this, 'casa', 760, 600, 100, acts.home)];
    label(this, 560, 684, 24, 'Tentar novamente');
    label(this, 760, 684, 24, 'Mapa');
    this.visible = false;
  }

  open(why: Why): void { this.reason.set(REASON[why]); this.age = 0; this.alpha = 0; this.visible = true; }
  /** False for a moment after it opens, so a late touch does not close it unread. */
  get ready(): boolean { return this.age >= 0.4; }
  close(): void { this.visible = false; this.age = -1; }

  press(x: number, y: number): void {
    if (!this.ready) return;
    const b = this.buttons.find((one) => one.hit(x, y));
    if (b) { this.game.sounds.play('ui_ok'); b.act(); }
  }
  hover(x: number, y: number): void { for (const b of this.buttons) b.hover(x, y); }
  update(dt: number): void {
    if (this.age < 0) return;
    this.age += dt;
    this.alpha = Math.min(1, this.age / 0.35);
    this.buttons.forEach((b, i) => b.update(dt, i === 0 ? Math.sin(this.age * 4) * 0.04 : 0));
  }
}
