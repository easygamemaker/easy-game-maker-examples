import { Group, RectShape, Scene, Sprite, type KeyEvent2D, type SceneParams, type Texture } from 'easy-game-maker';
import art from '../data/art.json';
import { FINAL } from '../data/stages';
import type { Game } from '../game';
import { withResult } from '../save';
import { createDive, DIVE, scaleAt, starsOfDive, stepDive, type Dive, type DiveEvent, type DiveInput, type DiveZombie } from '../sim/dive';
import { VIEW } from '../sim/tuning';
import { DiveGround } from '../view/DiveGround';
import { DiveSky, type Point } from '../view/DiveSky';
import { FailPanel } from '../view/FailPanel';
import { Film, type FilmData } from '../view/film';
import { RES } from '../view/screen';
import { Button } from '../view/Ui';
import { label, type Label } from '../view/words';

const FILMS = art as unknown as Readonly<Record<string, FilmData>>;
const PICTURES = ['mata-0', 'mata-1', 'mata-2', 'nuvem', 'fim-queda', 'rosto-laranja'] as const;
const STEP = 1 / 60;
/** Where the orange is on the screen. */
const HERO = { x: VIEW.w / 2, y: 350 } as const;
/** The pointer steers with full force from this distance of the orange. */
const FULL = 170;
const WIND = 7.2;
/** Seconds between the end of the fall and what comes after it. */
const AFTER = { won: 1.5, lost: 1.1 } as const;
const LEAF = 0.78;
const KEYS: Readonly<Record<string, readonly [x: number, y: number]>> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };

/** The last stage: the orange falls through the zombies of the cannon to the button of the antidote. */
export class DiveScene extends Scene {
  dive!: Dive;
  private game!: Game;
  private readonly stage = new Group();
  private readonly world = new Group();
  private readonly middle = new Group();
  private readonly front = new Group();
  private readonly hud = new Group();
  private ground: DiveGround | null = null;
  private sky!: DiveSky;
  private hero!: Sprite;
  private film!: Film;
  private films: readonly Film[] = [];
  private hearts: Sprite[] = [];
  private metres!: Label;
  private score!: Label;
  private hint!: Label;
  private hintPlate!: RectShape;
  private pop!: Label;
  private arrow!: Label;
  private veil!: RectShape;
  private panel!: FailPanel;
  private tools: Button[] = [];
  private paused = false;
  private left = false;
  private steer: { x: number; y: number } | null = null;
  private pressed = false;
  private readonly touch = matchMedia('(pointer: coarse)').matches;
  private readonly keys = new Set<string>();
  private tap = false;
  private spare = 0;
  private shake = 0;
  private hitAge = 9;
  private openAge = 9;
  private popAge = 9;
  private overAge = -1;
  private wind = 0;
  private readonly stops: (() => void)[] = [];

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    this.stage.scaleX = this.stage.scaleY = RES;
    this.add(this.stage);
    const cover = new Sprite({ texture: this.game.art.cover, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    cover.tint = [0.25, 0.22, 0.2, 1];
    this.stage.add(cover);
    label(this.stage, VIEW.w / 2, 330, 52, 'Fase final: a fábrica');
    label(this.stage, VIEW.w / 2, 410, 28, 'Carregando...');
    this.game.sounds.music('musica_fabrica');
    this.load().catch((error: unknown) => { console.error('The last stage could not load', error); if (!this.left) this.game.go('map'); });
  }

  override onDestroy(): void {
    this.left = true;
    for (const stop of this.stops) stop();
    this.free();
  }

  private free(): void {
    for (const f of this.films) f.release(this.game.app);
    for (const name of PICTURES) this.game.app.renderer.releaseTexture(`art/${name}.webp`);
  }

  private async load(): Promise<void> {
    const { app, cast } = this.game;
    cast.clear();
    const kinds: readonly DiveZombie[] = ['normal', 'kid', 'gordo'];
    const [film, ...voo] = await Promise.all(['queda', ...kinds.map((k) => `${k}-voo`)].map((id) => Film.load(app, id, FILMS[id]!)));
    const pictures = await Promise.all(PICTURES.map((n) => app.assets.loadImageFromUrl(`art/${n}.webp`)));
    this.films = [film!, ...voo];
    if (this.left) { this.free(); return; }
    this.film = film!;
    this.build(pictures, new Map(kinds.map((k, i) => [k, voo[i]!])));
    this.listen();
    this.restart();
  }

  private build(pictures: readonly Texture[], zombies: ReadonlyMap<DiveZombie, Film>): void {
    const { ui, art: shared } = this.game;
    const [far, mid, near, cloud, lost, face] = pictures as [Texture, Texture, Texture, Texture, Texture, Texture];
    this.stage.removeAll();
    this.stage.add(this.world, this.hud);
    const soil = new Group();
    this.world.add(soil, this.middle, this.front);
    this.ground = new DiveGround(soil, [far, mid, near]);
    this.hero = new Sprite({ x: HERO.x, y: HERO.y });
    const overHero = new Group();
    this.sky = new DiveSky(this.middle, overHero, shared.ball, cloud, zombies);
    this.front.add(this.hero, overHero);

    this.veil = new RectShape({ x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h, fill: '#ffe9a8' });
    this.hud.add(this.veil);
    const plate = new RectShape({ x: VIEW.w / 2, y: 36, width: 620, height: 54, fill: '#2a1208' });
    plate.alpha = 0.55;
    this.hud.add(plate);
    this.metres = label(this.hud, 430, 36, 30);
    this.score = label(this.hud, 850, 36, 26);
    this.hearts = Array.from({ length: DIVE.hearts }, (_, i) => {
      const s = new Sprite({ texture: face, x: 590 + i * 50, y: 36, height: 44, width: (44 * face.width) / face.height });
      this.hud.add(s);
      return s;
    });
    this.hintPlate = new RectShape({ x: VIEW.w / 2, y: 646, width: 720, height: 60, fill: '#2a1208' });
    this.hintPlate.alpha = 0.6;
    this.hud.add(this.hintPlate);
    this.hint = label(this.hud, VIEW.w / 2, 646, 34);
    this.pop = label(this.hud, VIEW.w / 2, 190, 46);
    this.arrow = label(this.hud, 0, 0, 54, '●');
    const pause = new Button(ui, this.hud, 'pausa', 1222, 52, 72, () => { this.paused = !this.paused; ui.set(pause.sprite, this.paused ? 'jogar' : 'pausa', 72); });
    const sound = new Button(ui, this.hud, this.game.save.muted ? 'mudo' : 'som', 1138, 52, 72, () => {
      this.game.keep({ ...this.game.save, muted: !this.game.save.muted });
      ui.set(sound.sprite, this.game.save.muted ? 'mudo' : 'som', 72);
    });
    this.tools = [pause, sound];
    this.panel = new FailPanel(this.game, lost, { again: () => this.restart(), home: () => this.game.go('map') });
    this.hud.add(this.panel);
  }

  private restart(): void {
    this.dive = createDive(1 + Math.floor(Math.random() * 1e6));
    this.sky.clear();
    this.panel.close();
    this.steer = null;
    this.tap = false;
    this.spare = this.shake = this.wind = 0;
    this.hitAge = this.openAge = this.popAge = 9;
    this.overAge = -1;
    this.game.sounds.hush(false);
  }

  private aim(x: number, y: number): void {
    const [dx, dy] = [(x - HERO.x) / FULL, (y - HERO.y) / FULL];
    const n = Math.max(1, Math.hypot(dx, dy));
    this.steer = { x: dx / n, y: dy / n };
  }

  private listen(): void {
    const { input } = this.game.app;
    this.stops.push(
      this.game.pointer('pointerdown', (x, y) => {
        if (this.panel.visible) return;
        const tool = this.tools.find((b) => b.hit(x, y));
        if (tool) { this.game.sounds.play('ui_ok'); tool.act(); return; }
        this.pressed = this.tap = true;
        this.aim(x, y);
      }),
      this.game.pointer('pointermove', (x, y) => {
        this.panel.hover(x, y);
        for (const b of this.tools) b.hover(x, y);
        // A mouse steers without a press. A finger only moves while it touches.
        if (this.pressed || !this.touch) this.aim(x, y);
      }),
      this.game.pointer('pointerup', (x, y) => {
        if (this.panel.visible) this.panel.press(x, y);
        if (this.touch) this.steer = null;
        this.pressed = false;
      }),
    );
    const down = (e: KeyEvent2D): void => {
      if (KEYS[e.code]) { this.keys.add(e.code); this.steer = null; }
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { if (this.panel.visible) { if (this.panel.ready) this.restart(); } else this.tap = true; }
    };
    const up = (e: KeyEvent2D): void => { this.keys.delete(e.code); };
    input.on<KeyEvent2D>('keydown', down);
    input.on<KeyEvent2D>('keyup', up);
    this.stops.push(() => { input.off('keydown', down as (e: unknown) => void); input.off('keyup', up as (e: unknown) => void); });
  }

  private get input(): DiveInput {
    let [x, y] = [0, 0];
    for (const code of this.keys) { x += KEYS[code]![0]; y += KEYS[code]![1]; }
    const n = Math.max(1, Math.hypot(x, y));
    const steer = x || y ? { x: x / n, y: y / n } : this.steer;
    return { ...(steer ? { steer } : {}), tap: this.tap };
  }

  override onUpdate(dt: number): void {
    if (!this.ground) return;
    for (const b of this.tools) b.update(dt);
    if (this.paused) return;
    this.spare = Math.min(0.1, this.spare + dt);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      this.dive = stepDive(this.dive, this.input, STEP);
      this.tap = false;
      for (const e of this.dive.events) this.hear(e);
    }
    this.blow(dt);
    this.finish(dt);
    this.draw(dt);
  }

  /** The wind of the fall: one sound after the other, a little over each other. */
  private blow(dt: number): void {
    if (this.overAge >= 0) return;
    this.wind -= dt;
    if (this.wind > 0) return;
    this.wind = WIND;
    this.game.sounds.play('vento', this.dive.phase === 'fall' ? 1 : 0.5);
  }

  private hear(e: DiveEvent): void {
    const { sounds } = this.game;
    switch (e.type) {
      case 'shot': sounds.play('canhao', 0.55); break;
      case 'ring': sounds.play('anel', 0.9); this.shout(`+${DIVE.ringPoints}`); break;
      case 'heart': this.shout('Vida recuperada!'); break;
      case 'hit': sounds.play('pancada'); sounds.play('zumbi_ai', 0.8); this.hitAge = 0; this.shake = 18; break;
      case 'open': sounds.play('folha'); this.openAge = 0; break;
      case 'won': sounds.hush(true); sounds.play('botao'); this.shake = 14; this.overAge = 0; break;
      case 'lost': sounds.hush(true); sounds.play('derrota'); this.shake = 14; this.overAge = 0; break;
      default: break;
    }
  }

  private shout(words: string): void { this.pop.set(words); this.popAge = 0; }

  private finish(dt: number): void {
    if (this.overAge < 0) return;
    const before = this.overAge;
    this.overAge += dt;
    const { phase, why, score } = this.dive;
    if (phase === 'won' && before < AFTER.won && this.overAge >= AFTER.won) {
      this.game.keep(withResult(this.game.save, FINAL, starsOfDive(this.dive), score));
      this.game.go('movie', { film: 'final' });
    }
    if (phase === 'lost' && before < AFTER.lost && this.overAge >= AFTER.lost) this.panel.open(why!);
  }

  /** From a place in the air to the screen, which turns around the orange. */
  private readonly project = (x: number, y: number, z: number): Point => {
    const d = this.dive;
    const k = scaleAt(d.alt, z);
    const [dx, dy] = [(x - d.x) * k, (y - d.y) * k];
    const [c, s] = [Math.cos(d.spin), Math.sin(d.spin)];
    return { x: HERO.x + dx * c - dy * s, y: HERO.y + dx * s + dy * c, k };
  };

  private draw(dt: number): void {
    const d = this.dive;
    this.hitAge += dt; this.openAge += dt; this.popAge += dt;
    this.shake *= Math.exp(-dt * 7);
    this.world.x = Math.sin(d.time * 71) * this.shake;
    this.world.y = Math.cos(d.time * 83) * this.shake;
    const button = this.project(0, 0, 0);
    this.ground!.draw(button.x, button.y, d.alt, d.spin);
    this.sky.draw(d, this.project, dt);
    this.drawHero();
    this.drawHud(button);
    this.panel.update(dt);
  }

  private drawHero(): void {
    const d = this.dive;
    const lean = Math.cos(d.spin) * d.vx - Math.sin(d.spin) * d.vy;
    const hurt = this.hitAge < this.film.end('batida');
    const opening = d.phase !== 'fall' && this.openAge < this.film.end('abre');
    if (opening) this.film.show(this.hero, 'abre', this.openAge);
    else if (d.phase === 'glide' || d.why === 'missed' || d.phase === 'won') this.film.show(this.hero, 'folha', d.time);
    else if (hurt || d.phase === 'lost') this.film.show(this.hero, 'batida', Math.min(this.hitAge, this.film.end('batida')));
    else this.film.show(this.hero, 'queda', d.time);
    const gliding = this.openAge < 9 || d.phase === 'glide' ? 1 - (1 - LEAF) * Math.min(1, this.openAge / 1.2) : 1;
    const size = d.phase === 'glide' || d.phase === 'won' || d.why === 'missed' ? gliding : 1;
    // A lost orange goes on falling: it gets small.
    const away = d.phase === 'lost' && d.why !== 'missed' ? Math.max(0.15, 1 - this.overAge * 0.8) : 1;
    this.hero.scaleX = this.hero.scaleY = size * away;
    this.hero.rotation = (lean / DIVE.steer) * 0.32 + (d.phase === 'lost' ? this.overAge * 5 : 0) * (d.why === 'missed' ? 0 : 1);
    this.hero.alpha = d.safe > 0 && d.phase !== 'lost' && Math.sin(d.time * 34) > 0.2 ? 0.45 : 1;
  }

  private drawHud(button: Point): void {
    const d = this.dive;
    this.metres.set(`${Math.max(0, Math.round(d.alt / 20) * 10)} m`);
    this.score.set(`${d.score} pontos`);
    this.hearts.forEach((s, i) => { s.alpha = i < d.hearts ? 1 : 0.2; });
    const canOpen = d.phase === 'fall' && d.alt <= DIVE.openFrom;
    let hint = '';
    if (canOpen) hint = 'Toque agora para abrir a folha!';
    else if (d.phase === 'fall' && d.time < 5) hint = 'Passe pelos anéis e desvie dos zumbis';
    else if (d.phase === 'glide' && this.openAge > 0.8 && d.alt > 60) hint = 'Pouse no botão vermelho';
    this.hint.set(hint);
    this.hintPlate.visible = hint !== '';
    this.hint.show(!canOpen || Math.sin(d.time * 14) > -0.5);
    this.pop.show(this.popAge < 1);
    // The way to the button when it is out of the screen.
    const out = button.x < 40 || button.x > VIEW.w - 40 || button.y < 90 || button.y > VIEW.h - 40;
    this.arrow.show(out && this.overAge < 0);
    this.arrow.move(Math.min(VIEW.w - 50, Math.max(50, button.x)), Math.min(VIEW.h - 50, Math.max(100, button.y)));
    this.veil.visible = d.phase === 'won';
    this.veil.alpha = Math.min(1, Math.max(0, this.overAge) / 1.2);
  }
}
