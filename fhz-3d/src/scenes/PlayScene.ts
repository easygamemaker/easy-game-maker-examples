import { Group, RectShape, Scene, Sprite, type SceneParams , type Texture } from 'easy-game-maker';
import { FRUIT_LOOKS, STRIDE } from '../data/looks';
import { STAGES, type StageCard } from '../data/stages';
import type { Game } from '../game';
import { withResult } from '../save';
import { preview, pull, type Vec } from '../sim/sling';
import { BLAST, FLOOR, FRUITS, REST, TIME, VIEW, WORLD_W, ZOMBIES, type FruitId } from '../sim/tuning';
import { createWorld, starsOf, fruitsLeft, step, type Input, type SimEvent, type World } from '../sim/world';
import { Band } from '../view/Band';
import { bandHold } from '../view/hold';
import { ResultPanel } from '../view/ResultPanel';
import { RES } from '../view/screen';
import { Button } from '../view/Ui';
import { label, type Label } from '../view/words';

const STEP = 1 / 60;
const PLACE = { w: 1700, h: 721, y: -50 } as const;
const GROUND = { h: 310, y: 498 } as const;
const CAMERA_END = WORLD_W - VIEW.w;
const INTRO = { out: 1.6, back: 3.4, go: 4.3 } as const;
const GRAB = 110;
const DOTS = 7;
/** Seconds that the pulp takes to reach the ground. */
const FALL = [0.12, 0.77] as const;
/** A puddle lies a little above the line of the feet, in the grass. */
const LAWN = 6;
const SHAKE = { blast: 16, blow: 10, kill: 6 } as const;
const SEEDS = 12;
/** The slingshot starts to fall this long after the zombie arrives. */
const TEAR = 0.45;
const ICON = { x: 560, y: 37, gap: 42, h: 40 } as const;
/** Second of each clip when only a puddle is left on the ground. */
const MELT_AT = 2.9;
const PUDDLE = { fruit: 1.6, zombie: 3.8 } as const;
/** Who is in front of whom: a puddle never covers the feet of who walks over it. */
const DEPTH = { ground: 0, puddle: 1, shadow: 2, sling: 3, body: 4, fruit: 5, pulp: 6, dots: 7 } as const;

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export class PlayScene extends Scene {
  world!: World;
  private game!: Game;
  private readonly stage = new Group();
  private readonly far = new Group();
  private readonly near = new Group();
  private readonly hud = new Group();
  private fruit!: Sprite;
  private fruitShadow!: Sprite;
  /** What is left of the fruits that burst. */
  private pulps: { sprite: Sprite; id: FruitId; x: number; y: number; age: number }[] = [];
  private seeds: Sprite[] = [];
  private flash!: Sprite;
  private flashAge = 9;
  private shake = 0;
  /** The fruit of the present shot: the hero of the last blow. */
  private hero: FruitId = 'laranja';
  private icons: { sprite: Sprite; id: FruitId }[] = [];
  private zombies: { sprite: Sprite; shadow: Sprite; walked: number }[] = [];
  private slingSprite!: Sprite;
  private back!: Band;
  private front!: Band;
  private dots: RectShape[] = [];
  private word!: Sprite;
  private result!: ResultPanel;
  private tools: Button[] = [];
  private paused = false;
  private index = 0;
  /** Seconds to the next moan of a zombie. */
  private moan = 2;
  /** Seconds until each fallen zombie melts. */
  private melting: number[] = [];
  private score!: Label;
  private plate!: RectShape;
  private veil!: RectShape;
  private band!: RectShape;
  private face!: Sprite;
  private cam = 0;
  private time = 0;
  private spare = 0;
  private drag: Vec | null = null;
  private pan: number | null = null;
  private next: Input = {};
  private readonly stops: (() => void)[] = [];

  override onCreate(params?: SceneParams): void {
    const { game, index } = params as unknown as { game: Game; index: number };
    this.game = game;
    this.index = index;
    this.stage.scaleX = this.stage.scaleY = RES;
    this.add(this.stage);
    this.stage.add(this.far);
    this.stage.add(this.near);
    this.stage.add(this.hud);
    this.build();
    this.listen();
    this.restart();
    this.game.sounds.music(`musica_${this.card.place}`);
  }

  override onDestroy(): void { for (const stop of this.stops) stop(); }

  private picture(texture: Texture, x: number, y: number, width: number, height: number, into: Group, ax = 0, ay = 0): Sprite {
    const s = new Sprite({ texture, x, y, width, height });
    s.anchorX = ax; s.anchorY = ay;
    into.add(s);
    return s;
  }

  private build(): void {
    const { art, cast, ui } = this.game;
    const { place, stage } = this.card;
    this.picture(cast.place(place), 0, PLACE.y, PLACE.w, PLACE.h, this.far);
    // Every other piece is mirrored, so the edges always meet.
    const soil = cast.ground(place);
    const wide = (GROUND.h * soil.width) / soil.height;
    for (let i = 0; i * wide < WORLD_W; i++) this.picture(soil, (i + 0.5) * wide, GROUND.y, wide + 1, GROUND.h, this.near, 0.5).scaleX = i % 2 ? -1 : 1;
    this.picture(art.shadow, REST.x, FLOOR + 6, 300, 60, this.near, 0.5, 0.5);
    this.slingSprite = this.picture(art.sling, REST.x + 2, FLOOR + 22, 224, 261, this.near, 0.47, 1);
    this.fruitShadow = this.picture(art.shadow, 0, FLOOR + 4, 120, 26, this.near, 0.5, 0.5);
    this.zombies = this.card.stage.zombies.map(() => ({
      shadow: this.picture(art.shadow, 0, FLOOR + 2, 150, 34, this.near, 0.5, 0.5), sprite: this.picture(art.shadow, 0, 0, 1, 1, this.near), walked: 0,
    }));
    this.back = new Band('back');
    this.near.add(this.back);
    this.fruit = this.picture(art.shadow, 0, 0, 1, 1, this.near);
    this.front = new Band('front');
    this.near.add(this.front);
    this.dots = Array.from({ length: DOTS }, (_, i) => { const d = new RectShape({ x: 0, y: 0, width: 20 - i * 1.6, height: 20 - i * 1.6, fill: '#ffffff' }); d.rotation = Math.PI / 4; this.near.add(d); return d; });
    for (const { sprite, shadow } of this.zombies) { sprite.zIndex = DEPTH.body; shadow.zIndex = DEPTH.shadow; }
    this.slingSprite.zIndex = this.back.zIndex = DEPTH.sling;
    this.fruitShadow.zIndex = DEPTH.shadow;
    this.fruit.zIndex = this.front.zIndex = DEPTH.fruit;
    for (const d of this.dots) d.zIndex = DEPTH.dots;
    this.seeds = Array.from({ length: SEEDS }, () => { const seed = ui.add(this.near, 'semente', 0, 0, 20); seed.zIndex = DEPTH.fruit; return seed; });
    this.flash = this.picture(art.flash, 0, 0, BLAST * 2.6, BLAST * 2.6, this.near, 0.5, 0.5);
    this.flash.zIndex = DEPTH.dots;
    this.veil = new RectShape({ x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h, fill: '#0a0612' });
    this.band = new RectShape({ x: VIEW.w / 2, y: 330, width: VIEW.w, height: 330, fill: '#ffc21a' });
    this.hud.add(this.veil);
    this.hud.add(this.band);
    this.face = this.picture(cast.face(stage.fruits[0]!), 0, 320, 470, 516, this.hud, 0.5, 0.5);
    this.word = this.game.ui.add(this.hud, 'pronto', VIEW.w / 2, 290, 170);
    this.plate = new RectShape({ x: 660, y: 36, width: 670, height: 54, fill: '#2a1208' });
    this.plate.alpha = 0.55;
    this.hud.add(this.plate);
    this.score = label(this.hud, 435, 36, 30);
    this.icons = stage.fruits.map((id, i) => {
      const face = cast.face(id);
      return { id, sprite: this.picture(face, ICON.x + i * ICON.gap, ICON.y, (ICON.h * face.width) / face.height, ICON.h, this.hud, 0.5, 0.5) };
    });
    const pause = new Button(ui, this.hud, 'pausa', 1222, 52, 72, () => { this.paused = !this.paused; ui.set(pause.sprite, this.paused ? 'jogar' : 'pausa', 72); });
    const sound = new Button(ui, this.hud, this.game.save.muted ? 'mudo' : 'som', 1138, 52, 72, () => {
      this.game.keep({ ...this.game.save, muted: !this.game.save.muted });
      ui.set(sound.sprite, this.game.save.muted ? 'mudo' : 'som', 72);
    });
    this.tools = [pause, sound];
    this.result = new ResultPanel(this.game, {
      home: () => this.game.go('map'), again: () => this.restart(),
      next: () => this.game.enter(this.index + 1),
    });
    this.hud.add(this.result);
  }

  private restart(): void {
    this.world = createWorld(this.card.stage);
    this.time = this.spare = 0;
    this.drag = this.pan = null;
    this.next = {};
    this.result.close();
    this.game.sounds.hush(false);
    this.back.visible = this.front.visible = true;
    for (const z of this.zombies) z.walked = 0;
    for (const p of this.pulps) this.near.remove(p.sprite);
    this.pulps = [];
    this.melting = [];
    this.shake = 0;
    this.flashAge = 9;
  }

  private get card(): StageCard { return STAGES[this.index]!; }
  private get playing(): boolean { return this.time > INTRO.back && this.world.phase === 'play'; }

  private listen(): void {
    const on = (name: 'pointerdown' | 'pointermove' | 'pointerup', act: (x: number, y: number, cancelled: boolean) => void): void => { this.stops.push(this.game.pointer(name, act)); };
    on('pointerdown', (x, y) => {
      if (this.result.visible) return;
      const tool = this.tools.find((b) => b.hit(x, y));
      if (tool) { this.game.sounds.play('ui_ok'); tool.act(); return; }
      if (this.paused) return;
      const f = this.world.fruit;
      if (!this.playing || !f) return;
      if (f.state === 'flight') this.next = { ...this.next, tap: true };
      else if (f.state === 'sling' && Math.hypot(x + this.cam - f.x, y - f.y) < GRAB) { this.drag = { x: 0, y: 0 }; this.game.sounds.play('puxar', 0.7); }
      else this.pan = x;
    });
    on('pointermove', (x, y) => {
      this.result.hover(x, y);
      for (const b of this.tools) b.hover(x, y);
      if (this.drag) this.drag = pull(x + this.cam - REST.x, y - REST.y);
      else if (this.pan !== null) { this.cam = Math.min(CAMERA_END, Math.max(0, this.cam + this.pan - x)); this.pan = x; }
    });
    on('pointerup', (x, y, cancelled) => {
      if (this.result.visible) this.result.press(x, y);
      if (this.drag && !cancelled) this.next = { ...this.next, release: this.drag };
      this.drag = this.pan = null;
    });
  }

  override onUpdate(dt: number): void {
    for (const b of this.tools) b.update(dt);
    if (this.paused) return;
    const before = this.time;
    this.speak(before, before + dt);
    this.time += Math.min(dt, 0.1);
    this.spare = Math.min(0.1, this.spare + dt);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      if (this.time < INTRO.back) continue;
      this.advance();
    }
    this.moveCamera(dt);
    this.draw(dt);
  }

  private advance(): void {
    const before = this.world;
    this.world = step(before, this.next, STEP);
    this.next = {};
    this.world.zombies.forEach((z, i) => { this.zombies[i]!.walked += before.zombies[i]!.x - z.x; });
    for (const e of this.world.events) this.hear(e);
  }

  private hear(e: SimEvent): void {
    const { sounds } = this.game;
    switch (e.type) {
      case 'launch': this.hero = e.fruit; sounds.play('soltar', 0.8); this.back.release(); this.front.release(); break;
      case 'burst':
        sounds.play('estouro', 0.9);
        this.pulps.push({ sprite: this.picture(this.game.art.shadow, 0, 0, 1, 1, this.near), id: e.fruit, x: e.x, y: e.y, age: 0 });
        break;
      case 'kill': this.shake = Math.max(this.shake, SHAKE.kill); sounds.play('pancada'); sounds.play('zumbi_ai', 0.8); this.melting.push(MELT_AT); sounds.hush(false); break;
      case 'hit': sounds.play('pancada'); sounds.play('zumbi_ai', 0.8); break;
      case 'bounce': sounds.play('quique', 0.7); break;
      case 'power': sounds.play(e.fruit === 'melancia' ? 'cuspe' : 'poder', 0.9); break;
      case 'blast': this.shake = SHAKE.blast; this.flashAge = 0; this.flash.x = e.x; this.flash.y = e.y; sounds.play('explosao'); break;
      case 'load': sounds.play('carregar', 0.7); break;
      case 'attack': sounds.play('ataque'); break;
      case 'lastBlow': this.shake = SHAKE.blow; this.aim(); sounds.hush(true); sounds.play('golpe'); break;
      case 'won': case 'lost': this.finish(e.type === 'won'); break;
      default: break;
    }
  }

  /** Puts the face of the present fruit in the last blow. */
  private aim(): void {
    const texture = this.game.cast.face(this.hero);
    this.face.texture = texture;
    this.face.height = 516;
    this.face.width = (516 * texture.width) / texture.height;
  }

  private finish(won: boolean): void {
    const stars = starsOf(fruitsLeft(this.world));
    this.game.sounds.hush(true);
    this.game.sounds.play(won ? 'vitoria' : 'derrota');
    if (won) this.game.keep(withResult(this.game.save, this.index, stars, this.world.score));
    this.result.open(won, stars);
  }

  /** The countdown, the moans and the melting: sounds of a moment, not of a rule. */
  private speak(from: number, to: number): void {
    const { sounds } = this.game;
    const passes = (t: number): boolean => from < t && to >= t;
    if (passes(INTRO.out)) sounds.play('pronto', 0.9);
    if (passes(INTRO.back)) sounds.play('ja', 0.9);
    this.moan -= to - from;
    if (this.moan < 0 && this.world.phase === 'play' && this.world.zombies.some((z) => z.state === 'walk')) {
      this.moan = 3 + Math.random() * 3;
      sounds.play(Math.random() < 0.5 ? 'zumbi_1' : 'zumbi_2', 0.45);
    }
    if (this.world.phase === 'blow') return;
    this.melting = this.melting.map((t) => t - (to - from)).filter((t) => { if (t <= 0) sounds.play('derreter', 0.8); return t > 0; });
  }

  private moveCamera(dt: number): void {
    const { world, time } = this;
    if (time < INTRO.back) {
      this.cam = CAMERA_END * (time < INTRO.out ? smooth(time / INTRO.out) : 1 - smooth((time - INTRO.out) / (INTRO.back - INTRO.out)));
      return;
    }
    const f = world.fruit;
    const falling = world.zombies.find((z) => z.state === 'struck' || (z.state === 'dying' && world.phase === 'cleared' && z.age < 9));
    let target: number | null = null;
    if (falling) target = falling.x - VIEW.w * 0.42;
    else if (f && f.state !== 'sling') target = f.x - VIEW.w * 0.45;
    else if (this.pan === null && f?.state === 'sling' && f.age < 1) target = 0;
    if (target !== null) this.cam = mix(this.cam, Math.min(CAMERA_END, Math.max(0, target)), 1 - Math.exp(-dt * 6));
  }

  private draw(dt: number): void {
    this.far.x = -this.cam * ((PLACE.w - VIEW.w) / CAMERA_END);
    this.shake *= Math.exp(-dt * 7);
    this.near.x = -this.cam + Math.sin(this.time * 71) * this.shake;
    this.near.y = this.far.y = Math.cos(this.time * 83) * this.shake * 0.6;
    this.drawZombies();
    this.drawFruit(dt);
    this.drawPulps(dt);
    this.drawSeeds();
    this.drawFlash(dt);
    this.drawSling();
    this.drawHud();
    this.result.update(dt);
  }

  private drawZombies(): void {
    this.world.zombies.forEach((z, i) => {
      const { sprite, shadow, walked } = this.zombies[i]!;
      const film = this.game.cast.film(z.id);
      // Two moments that are not filmed: the shock of a first hit and the hands on the slingshot.
      const shock = z.state === 'flinch' ? Math.exp(-z.age * 5) * Math.cos(z.age * 14) : 0;
      const pull = z.state === 'attack' ? Math.sin(Math.min(1, z.age / TEAR) * Math.PI) : 0;
      sprite.x = z.x + shock * 18 - pull * 46;
      sprite.rotation = shock * 0.16 - pull * 0.2;
      sprite.y = FLOOR;
      const dying = z.state === 'dying';
      if (dying) film.show(sprite, 'morte', z.age);
      else film.show(sprite, 'andar', walked / STRIDE[z.id] + i * 0.7);
      sprite.alpha = dying ? 1 - smooth((z.age - 6) / 1.5) : 1;
      sprite.zIndex = dying && z.age > PUDDLE.zombie ? DEPTH.puddle : DEPTH.body;
      shadow.x = z.x;
      shadow.alpha = dying ? Math.max(0, 0.8 - z.age * 1.5) : 0.8;
      shadow.width = ZOMBIES[z.id].h * 0.8;
    });
  }

  private drawFruit(dt: number): void {
    const f = this.world.fruit;
    const film = this.game.cast.film(f?.id ?? this.hero);
    this.fruit.visible = this.fruitShadow.visible = Boolean(f) && f!.state !== 'burst';
    const hold = bandHold(f, this.drag, f ? FRUITS[f.id].r : 0);
    if (f) {
      const at = f.state === 'sling' && this.drag ? { x: REST.x + this.drag.x, y: REST.y + this.drag.y } : f;
      this.fruit.x = at.x;
      this.fruit.y = at.y;
      this.fruit.alpha = 1;
      this.fruit.rotation = 0;
      this.fruit.scaleX = this.fruit.scaleY = 1;
      if (f.state === 'flight') {
        if (f.powered) film.show(this.fruit, 'poder', f.powerAge); else film.show(this.fruit, 'parada', f.age);
        this.fruit.rotation = Math.atan2(f.vy, Math.max(200, f.vx)) * (f.powered ? FRUIT_LOOKS[f.id].turn : 0.55);
        const rush = Math.min(0.16, Math.hypot(f.vx, f.vy) / 9000);
        this.fruit.scaleX = 1 + rush;
        this.fruit.scaleY = 1 - rush * 0.7;
      } else {
        film.show(this.fruit, 'parada', this.time);
        const pop = smooth(f.age / 0.25);
        this.fruit.scaleX = this.fruit.scaleY = 0.4 + 0.6 * pop;
      }
      this.fruitShadow.x = at.x;
      this.fruitShadow.alpha = Math.max(0, 0.75 - (FLOOR - at.y) / 700);
    }
    this.back.update(hold, dt);
    this.front.update(hold, dt);
    const path = this.drag && f ? preview(this.drag, f.id, DOTS) : [];
    this.dots.forEach((d, i) => {
      d.visible = Boolean(path[i]);
      if (path[i]) { d.x = path[i]!.x; d.y = path[i]!.y; d.alpha = 0.95 - i * 0.11; }
    });
  }

  private drawPulps(dt: number): void {
    for (const p of this.pulps) {
      if (this.world.phase !== 'blow') p.age += dt;
      const film = this.game.cast.film(p.id);
      film.show(p.sprite, 'estouro', p.age);
      p.sprite.x = p.x;
      const size = mix(1, FRUIT_LOOKS[p.id].puddle, smooth((p.age - 0.15) / 0.9));
      p.sprite.scaleX = p.sprite.scaleY = size;
      // The pulp was filmed at one height: it slides to the ground of the stage while it falls.
      p.sprite.y = mix(p.y, FLOOR - LAWN - film.rest('estouro') * size, smooth((p.age - FALL[0]) / (FALL[1] - FALL[0])));
      p.sprite.alpha = 1 - smooth((p.age - 6) / 1.5);
      p.sprite.zIndex = p.age < PUDDLE.fruit ? DEPTH.pulp : DEPTH.puddle;
    }
  }

  private drawSeeds(): void {
    this.seeds.forEach((sprite, i) => {
      const seed = this.world.seeds[i];
      sprite.visible = Boolean(seed);
      if (seed) { sprite.x = seed.x; sprite.y = seed.y; sprite.rotation = Math.atan2(seed.vy, seed.vx); }
    });
  }

  private drawFlash(dt: number): void {
    this.flashAge += dt;
    this.flash.visible = this.flashAge < 0.45;
    this.flash.scaleX = this.flash.scaleY = 0.3 + 0.9 * (1 - Math.exp(-this.flashAge * 12));
    this.flash.alpha = Math.max(0, 1 - this.flashAge / 0.45);
  }

  /** A zombie that arrives tears the slingshot down: it falls, bounces once and lies on the grass. */
  private drawSling(): void {
    const age = (this.world.zombies.find((z) => z.state === 'attack')?.age ?? 0) - TEAR;
    const k = Math.min(1, Math.max(0, age) / 0.38);
    const bounce = age > 0.38 ? Math.exp(-(age - 0.38) * 7) * Math.abs(Math.sin((age - 0.38) * 11)) * 0.22 : 0;
    this.slingSprite.rotation = -1.42 * k * k + bounce;
    this.back.visible = this.front.visible = age <= 0;
    if (age > 0) this.fruit.visible = this.fruitShadow.visible = false;
  }

  private drawHud(): void {
    const { world, time } = this;
    const blow = world.phase === 'blow' ? world.phaseAge : -1;
    const over = world.phase === 'won' || world.phase === 'lost';
    const open = blow < 0 ? 0 : smooth(blow / 0.18) * (1 - smooth((blow - TIME.blow + 0.25) / 0.25));
    this.veil.alpha = open * 0.8;
    this.band.scaleY = open;
    this.band.visible = this.face.visible = blow >= 0;
    this.face.x = mix(-300, 400, 1 - (1 - Math.min(1, Math.max(0, blow) / 0.45)) ** 3) + Math.max(0, blow) * 34;
    this.face.alpha = open;
    this.plate.visible = time >= INTRO.back;
    this.score.set(time < INTRO.back ? '' : `${world.score} pontos`);
    const left = fruitsLeft(world);
    this.icons.forEach(({ sprite }, i) => {
      sprite.visible = time >= INTRO.back;
      sprite.alpha = i < this.icons.length - left ? 0.22 : 1;
    });
    const ready = time > INTRO.out && time < INTRO.back;
    const go = time >= INTRO.back && time < INTRO.go;
    this.word.visible = (ready || go) && !over;
    if (this.word.visible) {
      this.game.ui.set(this.word, ready ? 'pronto' : 'ja', ready ? 150 : 210);
      const age = time - (ready ? INTRO.out : INTRO.back);
      this.word.scaleX = this.word.scaleY = Math.min(1, age / 0.18) + Math.exp(-age * 7) * Math.sin(age * 20) * 0.25;
    }
  }
}
