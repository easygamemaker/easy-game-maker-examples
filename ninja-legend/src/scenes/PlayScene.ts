import { Camera, HitStop, Scene, type RectShape, type SceneParams } from 'easy-game-maker';
import { ROOMS, stageOf } from '../data/stages';
import type { Game } from '../game';
import { PAUSE } from '../input/touch';
import { LEVELS, withResult, type RoomResult } from '../save';
import { NO_INPUT, packInput } from '../sim/input';
import { PLAYER, TILE } from '../sim/tuning';
import { createWorld, stepWorld, type GameEvent, type RoomDef, type World } from '../sim/world';
import { gradeOf } from '../sim/score';
import { Hud } from '../ui/Hud';
import { Opening } from '../ui/Opening';
import { Overlay } from '../ui/Overlay';
import { kindsIn } from '../sim/room';
import { litAt } from '../sim/vision';
import { apart, foresee } from '../view/blowPlan';
import { applyFinish, type Finish } from '../view/finish';
import { LastBlow } from '../view/LastBlow';
import { LOOKS } from '../view/looks';
import { Rain } from '../view/Rain';
import { RoomView } from '../view/RoomView';
import { fitScreen, RES, VIEW } from '../view/screen';
import { box } from '../view/terrain';

/** `room` opens a room that is not on the list, such as the practice one. */
interface PlayParams { readonly game: Game; readonly index: number; readonly room?: RoomDef }

const ZOOM = 1.4;
/** Seconds of the fall, and of the tape running back to the start. */
const DEATH = { fall: 0.75, rewind: 0.85 } as const;
/** Seconds between the win and its result. */
const WON_WAIT = 0.7;
const FADE = 0.4;
/** Ticks the room stands still on a blow, so the eye can read it. */
const FREEZE = { kill: 15, last: 20, deflect: 7, blocked: 5, death: 10 } as const;
/** Height of a body, over its feet, where the light of a lamp is asked for, and from how much it counts. */
const LIGHT_AT = 30;
const LIT_FROM = 0.3;
const SHAKE = { kill: 5, fall: 4, deflect: 4, death: 12, shot: 3 } as const;

export class PlayScene extends Scene {
  world!: World;
  private params!: PlayParams;
  private view!: RoomView;
  private camera!: Camera;
  private readonly rain = new Rain(VIEW.w, VIEW.h);
  private hud!: Hud;
  private overlay!: Overlay;
  private readonly opening = new Opening();
  private veil!: RectShape;
  private paused = false;
  /** Whether the player asked to see the commands while playing. */
  private showsCommands = false;
  private dark = 1;
  private readonly stop = new HitStop();
  private readonly look: Finish = { chroma: 0, bloom: 1, focus: 0, rewind: 0, flash: 0, danger: 0 };
  private recording: number[] = [];
  private over = 0;
  /** The last blow of a stage, while it is on the screen. */
  private blow: LastBlow | null = null;
  /** Ticks the room still runs by itself under the last blow, and all it ran so. They do not count for the grade. */
  private alone = 0;
  private spared = 0;
  private time = 0;

  override onCreate(params?: SceneParams): void {
    this.params = params as unknown as PlayParams;
    const { game } = this.params;
    fitScreen(game.app, game.pace);
    this.fit();
    this.veil = box(0, 0, VIEW.w, VIEW.h, '#03040a');
    game.controls.takeAway();
    this.start();
    this.announce();
  }

  /** What depends on the size of the picture. */
  private fit(): void {
    const { game } = this.params;
    this.scaleX = this.scaleY = RES;
    this.hud = new Hud(game);
    this.overlay = new Overlay(game);
  }

  private get room(): RoomDef {
    return this.params.room ?? ROOMS[this.params.index]!;
  }

  private get stage(): ReturnType<typeof stageOf> {
    return stageOf(this.params.index);
  }

  private get endsStage(): boolean {
    const { stage, first } = this.stage;
    return !this.params.room && this.params.index === first + stage.rooms.length - 1;
  }

  /** Says where the room is, once: not again after each fall. */
  private announce(): void {
    const { stage, number, first } = this.stage;
    const n = this.params.index - first + 1;
    this.opening.show(this.params.room ? '' : `Fase ${number}: ${stage.name}`, this.params.room ? this.room.name : `${n}. ${this.room.name}`);
  }

  private start(): void {
    const { app, art, lights, sounds, controls } = this.params.game;
    this.endBlow();
    this.alone = this.spared = 0;
    for (const child of [...this.children]) this.remove(child);
    this.world = createWorld(this.room);
    this.recording = [];
    this.over = 0;
    this.paused = false;
    this.overlay.close();
    this.look.rewind = 0;
    controls.handOver();
    this.stop.clear();
    const { place } = this.stage.stage;
    sounds.enter(place);
    this.rain.visible = LOOKS[place].rain;
    this.view = new RoomView(app, art, this.world, lights, art.backdrops[place], LOOKS[place]);
    // The next room too: a fast player clears a room in five seconds.
    if (!this.params.room) this.params.game.falls.prepare(kindsIn(ROOMS.slice(this.params.index, this.params.index + 2)));
    this.view.onStep = () => sounds.play(Math.random() < 0.5 ? 'step_1' : 'step_2', 0.28);
    this.camera = new Camera(VIEW.w, VIEW.h).setWorld(this.view.lit)
      .setBounds(0, 0, this.world.tiles.cols * TILE, this.world.tiles.rows * TILE)
      .follow(this.view.playerSprite, { lerp: 0.12, offsetY: -100 });
    this.camera.zoom = ZOOM;
    this.camera.x = this.world.player.body.x;
    this.camera.y = this.world.player.body.y - 100;
    this.add(this.view.lit, this.view.marks, this.rain, this.hud, this.opening, this.overlay, this.veil);
  }

  override onFixedUpdate(): void {
    if (this.paused || this.stop.step()) return;
    if (this.blow) {
      this.runAlone();
      return;
    }
    if (this.world.status === 'dead') this.view.fall(1);
    if (this.world.status !== 'play' || this.params.game.controls.away) return;
    const b = this.world.player.body;
    const { x, y, scaleX } = this.view.lit;
    const input = this.params.game.controls.read(b.x * scaleX + x, (b.y - b.h * 0.55) * scaleX + y, this.world.player.face);
    const rolling = this.world.player.rollLeft > 0;
    this.recording.push(packInput(input));
    this.view.beforeTick();
    stepWorld(this.world, input);
    this.view.afterTick();
    if (!rolling && this.world.player.rollLeft > 0) this.params.game.sounds.play('roll', 0.5);
    for (const e of this.world.events) this.react(e);
  }

  private react(e: GameEvent): void {
    this.view.onEvent(e);
    if (e.kind === 'kill' && this.startBlow()) return;
    this.params.game.sounds.event(e, this.world);
    if (e.kind === 'kill') this.impact(SHAKE.kill, this.world.guards.every((g) => g.state === 'dead') ? FREEZE.last : FREEZE.kill);
    if (e.kind === 'wound') this.impact(SHAKE.kill, FREEZE.kill);
    if (e.kind === 'parry') this.impact(SHAKE.deflect, FREEZE.deflect);
    if (e.kind === 'deflect') this.impact(SHAKE.deflect, FREEZE.deflect);
    if (e.kind === 'blocked') this.impact(SHAKE.deflect, FREEZE.blocked);
    if (e.kind === 'shot') this.impact(SHAKE.shot, 0);
    if (e.kind === 'death') this.impact(SHAKE.death, FREEZE.death);
  }

  /** One tick of the room with nobody at the controls, while both bodies come to rest behind the paper. */
  private runAlone(): void {
    if (this.alone === 0 || this.world.status !== 'play') return;
    this.alone--;
    this.spared++;
    this.recording.push(packInput(NO_INPUT));
    this.view.beforeTick();
    stepWorld(this.world, NO_INPUT);
    this.view.afterTick();
  }

  /** The last guard of a room falls. Returns false when it has to be an ordinary blow. */
  private startBlow(): boolean {
    // Two guards may fall in the same tick.
    if (this.blow) return true;
    const { app, falls, sounds, save } = this.params.game;
    const kill = this.view.lastKill;
    if (this.params.room || !kill || this.world.guards.some((g) => g.state !== 'dead')) return false;
    const { kind } = this.world.guards[kill.index]!;
    if (!LastBlow.ready(falls, kind, kill.cut)) return false;
    const end = foresee(this.world, kill.index);
    if (!end) return false;
    const victim = kill.cut ? apart(this.world.tiles, end.victim, end.killer, kill.side) : end.victim;
    const rest = { ...end, victim };
    const { flash, shake } = save.value.options;
    this.blow = new LastBlow(app, falls, this.view, { ...kill, kind, rest, bright: litAt(this.world, victim.x, victim.y - LIGHT_AT) > LIT_FROM, flashes: flash / LEVELS, tilt: shake / LEVELS }, {
      back: () => sounds.finale('back'),
      land: () => {
        sounds.finale('fall');
        this.view.landed(kill.index, rest.victim);
        this.impact(SHAKE.fall, 0);
      },
    });
    this.view.holdBlood(kill.index, victim.x - end.victim.x);
    this.alone = rest.ticks;
    this.stop.clear();
    sounds.finale('blow');
    return true;
  }

  /** Draws the last blow over the room and hands the controls back when it ends. */
  private playBlow(real: number): void {
    if (!this.blow) return;
    this.blow.update(real);
    if (!this.blow.over) return;
    while (this.alone > 0 && this.world.status === 'play') this.runAlone();
    // Through the exit the room stops with the body in the air, so the picture stays until the result.
    if (this.world.status === 'won' && this.world.guards.some((g) => !g.body.ground)) return;
    this.endBlow();
  }

  private endBlow(): void {
    this.blow?.close();
    this.blow = null;
    this.params.game.sounds.finale('end');
  }

  private impact(shake: number, frames: number): void {
    this.camera.shake((shake * this.params.game.save.value.options.shake) / LEVELS, 0.18);
    this.stop.freeze(frames);
  }

  private pause(): void {
    this.paused = true;
    this.hud.visible = false;
    this.params.game.controls.handOver();
    this.overlay.pause(this.room.name, { resume: () => this.resume(), again: () => this.start(), leave: () => this.leave() });
  }

  private resume(): void {
    this.paused = false;
    // What was in the hand goes back to the belt, or letting go in the menu would throw it.
    this.world.held.aiming = false;
    this.overlay.close();
    this.params.game.controls.handOver();
  }

  private leave(): void {
    this.go('title');
  }

  private go(scene: 'title' | 'ending'): void {
    const { game } = this.params;
    this.paused = true;
    game.sounds.calm();
    game.app.scenes.restart(scene, { game } as unknown as SceneParams).catch((error: unknown) => console.error('The next screen could not open', error));
  }

  private open(index: number): void {
    const { game } = this.params;
    this.params = { game, index };
    this.dark = 1;
    if (fitScreen(game.app, game.pace)) this.fit();
    this.start();
    this.announce();
  }

  /** Stores the run and shows its grade. */
  private finishRoom(): void {
    const { game, index, room } = this.params;
    const { guards } = this.world;
    const stats = { ...this.world.stats, tick: this.world.stats.tick - this.spared };
    const score = gradeOf(stats, guards.length, this.room.par);
    const result: RoomResult = { grade: score.grade, style: score.style, ticks: stats.tick, scroll: stats.scroll };
    if (!room) game.save.set(withResult(game.save.value, this.room.id, result));
    const more = !room && index + 1 < ROOMS.length;
    const last = this.endsStage;
    const duel = this.world.boss !== null;
    const title = duel ? 'O Mestre caiu' : last ? 'Fase vencida' : 'Sala vencida';
    game.controls.handOver();
    this.overlay.result(title, this.room.name, { result, kills: `${stats.kills} de ${guards.length}`, alarms: stats.alarms }, {
      next: duel && !room ? () => this.go('ending') : more ? () => this.open(index + 1) : null, nextLabel: duel ? 'Ver o final' : last ? 'Próxima fase' : 'Próxima sala', again: () => this.start(), leave: () => this.leave(),
    });
  }

  /** Reads what is not part of the fight. Returns whether a menu is open. */
  private menus(real: number): boolean {
    const { controls } = this.params.game;
    const keys = controls.menu(real);
    if (this.overlay.visible) {
      controls.takeAway();
      this.overlay.update(real, keys);
      return this.paused;
    }
    const tap = controls.takeClick();
    const tapped = tap !== null && controls.device === 'touch' && Math.hypot(tap.x - PAUSE.x, tap.y - PAUSE.y) < PAUSE.r * 1.3;
    if (keys.includes('help')) this.showsCommands = !this.showsCommands;
    if (this.world.status === 'play' && (keys.includes('pause') || tapped || controls.takeAway())) this.pause();
    return this.paused;
  }

  override onUpdate(dt: number): void {
    const { app, sounds } = this.params.game;
    this.params.game.pace.watch();
    const real = app.timeScale > 0 ? dt / app.timeScale : dt;
    this.dark = Math.max(0, this.dark - real / FADE);
    this.veil.visible = this.dark > 0;
    this.veil.alpha = this.dark;
    if (this.menus(real)) {
      app.timeScale = 1;
      this.opening.update(0, false);
      return;
    }
    app.timeScale = this.world.focusing && this.world.status === 'play' ? PLAYER.focusScale : 1;
    this.time += real;
    const { fx } = this.view;
    this.rain.update(dt, this.camera.scrollX);
    this.camera.zoom = ZOOM * (1 + fx.punch);
    this.camera.update(real);
    this.view.lit.x += fx.kickX;
    this.view.lit.y += fx.kickY;
    if (this.look.rewind === 0) this.view.sync(this.stop.frozen || this.world.status !== 'play' ? 1 : app.fixedAlpha, real, dt);
    this.view.follow(this.camera.scrollX, this.camera.scrollY);
    this.hud.sync(this.world, real, this.showsCommands);
    this.playBlow(real);
    const clear = !this.overlay.visible && !this.blow;
    this.hud.visible = clear;
    this.opening.update(real, clear);
    this.rain.visible = LOOKS[this.stage.stage.place].rain && !this.blow?.white;
    sounds.sync(this.world);
    this.finish(real);
    if (this.world.status === 'dead') this.rewind(real);
    else if (this.world.status === 'won' && !this.overlay.visible && (!this.blow || this.blow.over)) {
      if (this.over === 0) sounds.play('win', 0.8);
      this.over += real;
      if (this.over > WON_WAIT) this.finishRoom();
    }
  }

  /** The tape runs back faster and faster, and the room starts again. */
  private rewind(real: number): void {
    this.over += real;
    const t = (this.over - DEATH.fall) / DEATH.rewind;
    if (t < 0) return;
    if (this.look.rewind === 0) this.params.game.sounds.play('rewind', 0.8);
    this.look.rewind = 1;
    if (t >= 1) this.start();
    else this.view.rewind(t * t);
  }

  private finish(real: number): void {
    if (this.blow?.white) {
      this.params.game.app.shaders.clearSceneEffects();
      return;
    }
    const { fx } = this.view;
    const ease = 1 - Math.exp(-real * 9);
    this.look.focus += ((this.world.focusing ? 1 : 0) - this.look.focus) * ease;
    this.look.danger += ((this.world.alarm > 0 ? 1 : 0) - this.look.danger) * ease;
    const flashes = this.params.game.save.value.options.flash / LEVELS;
    this.look.chroma = fx.chroma * flashes + this.look.focus * 0.12;
    this.look.flash = fx.flash * flashes;
    applyFinish(this.params.game.app, this.look, this.time);
  }

  override onDestroy(): void {
    this.endBlow();
    const { app } = this.params.game;
    app.timeScale = 1;
    app.lighting.reset();
    app.shaders.clearSceneEffects();
  }
}
