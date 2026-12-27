// Hot path: mutates in place for per-frame speed.
import { Group, Sprite, type App } from 'easy-game-maker';
import { BOSS } from '../sim/tuning';
import type { World } from '../sim/world';
import { bake, label, type Ctx } from './label';

const MARK = 30;
const GAP = 40;
/** Seconds a line stays, how long it takes to come and go, and the silence before the first one. */
const LINE = { stay: 4.6, fade: 0.4, wait: 3.6 } as const;
/** What he says with each life he has left. */
const LINES: Readonly<Record<number, string>> = {
  3: 'Mestre Genzo: Subiu tudo isso por um clã que não existe mais, Akemi?',
  2: 'Mestre Genzo: Fui eu que abri o portão. Alguém ia vender primeiro.',
  1: 'Mestre Genzo: Então venha. Do jeito que eu ensinei.',
  0: 'Mestre Genzo: Apague... a lanterna... quando sair.',
};

/** A lantern of the clan, lit or put out. */
function lantern(ctx: Ctx, lit: boolean): void {
  ctx.fillStyle = lit ? '#e02b46' : 'rgba(10, 12, 24, 0.8)';
  ctx.strokeStyle = lit ? '#ffd9a8' : '#59648a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(MARK / 2, MARK / 2, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(MARK / 2 - 6, 1, 12, 3);
  ctx.fillRect(MARK / 2 - 6, MARK - 4, 12, 3);
}

/** The name of the master, a lantern for each life, and what he says. */
export class BossBar extends Group {
  private readonly caption = label('Mestre Genzo', 640, 74, 20, '#ffffff', 'center');
  private readonly marks: Sprite[];
  private readonly line = label('', 640, 640, 22, '#f6eedc', 'center');
  private boss: World['boss'] = null;
  /** Whether his first line was heard to the end: a new try does not repeat it. */
  private greeted = false;
  private lives = -1;
  private age = 0;

  constructor(private readonly app: App) {
    super();
    this.marks = Array.from({ length: BOSS.lives }, (_, i) => new Sprite({ x: 640 + (i - (BOSS.lives - 1) / 2) * GAP, y: 104, width: MARK, height: MARK }));
    this.add(this.caption, ...this.marks, this.line);
    this.visible = false;
  }

  sync(w: World, dt: number): void {
    this.visible = w.boss !== null;
    if (!w.boss) return;
    const { lives } = w.boss;
    if (w.boss !== this.boss) {
      this.boss = w.boss;
      this.lives = -1;
    }
    if (lives !== this.lives) {
      const [lit, out] = [true, false].map((on) => bake(this.app, `boss-mark-${on}`, MARK, MARK, (ctx) => lantern(ctx, on)));
      this.marks.forEach((m, i) => { m.texture = (i < lives ? lit : out)!; });
      const first = this.lives < 0;
      this.age = !first ? 0 : this.greeted ? LINE.stay : -LINE.wait;
      this.lives = lives;
      this.line.text = LINES[lives] ?? '';
    }
    this.age += dt;
    if (lives === BOSS.lives && this.age >= LINE.stay) this.greeted = true;
    this.line.alpha = Math.max(0, Math.min(1, this.age / LINE.fade, (LINE.stay - this.age) / LINE.fade));
    this.line.visible = this.line.alpha > 0;
  }
}
