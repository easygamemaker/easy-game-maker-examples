import type { App, PointerEvent2D, Texture } from 'easy-game-maker';
import type { Sounds } from './audio/Sounds';
import { FINAL } from './data/stages';
import { store, type Save } from './save';
import type { Cast } from './view/Cast';
import { RES } from './view/screen';
import type { Ui } from './view/Ui';

export interface Art { readonly sling: Texture; readonly shadow: Texture; readonly flash: Texture; readonly cover: Texture; readonly won: Texture; readonly lost: Texture; readonly ball: Texture }
export type SceneName = 'title' | 'map' | 'loading' | 'play' | 'movie' | 'dive' | 'ending';
const SCENES: readonly SceneName[] = ['title', 'map', 'loading', 'play', 'movie', 'dive', 'ending'];

/** What every scene shares. */
export class Game {
  /** The finger that counts: a second one does nothing until this one leaves. */
  private held: number | null = null;
  private cancelled: number | null = null;

  constructor(readonly app: App, readonly art: Art, readonly cast: Cast, readonly ui: Ui, readonly sounds: Sounds, public save: Save) {
    sounds.mute(save.muted);
    app.input.on<PointerEvent2D>('pointerdown', (e) => { this.held ??= e.pointerId; });
    app.input.on<PointerEvent2D>('pointerup', (e) => { if (e.pointerId === this.held) queueMicrotask(() => { this.held = null; }); });
    // The engine tells a touch taken by the system as a normal release. This runs before it.
    window.addEventListener('pointercancel', (e) => { this.cancelled = e.pointerId; }, true);
    window.addEventListener('blur', () => { this.held = null; });
  }

  keep(save: Save): void {
    this.save = save;
    this.sounds.mute(save.muted);
    store(save);
  }

  go(scene: SceneName, params: object = {}): void {
    const { scenes } = this.app;
    // Later, or the touch that leaves a scene would also reach the next one.
    queueMicrotask(() => { scenes.restart(scene, { game: this, ...params }).catch((error: unknown) => console.error(`The scene ${scene} could not open`, error)); });
    // A scene left behind would keep listening to the pointer.
    for (const other of SCENES) if (other !== scene) queueMicrotask(() => scenes.destroyScene(other));
  }

  /** The way into a stage. The last one starts with a film. */
  enter(index: number): void {
    if (index >= FINAL) this.go('movie', { film: 'antidoto' }); else this.go('loading', { index });
  }

  /** Listens to the pointer in units of the stage. `cancelled` says that the system took the touch away. Returns how to stop. */
  pointer(name: 'pointerdown' | 'pointermove' | 'pointerup', act: (x: number, y: number, cancelled: boolean) => void): () => void {
    const run = (e: PointerEvent2D): void => { if (this.held === null || e.pointerId === this.held) act(e.x / RES, e.y / RES, e.pointerId === this.cancelled); };
    this.app.input.on<PointerEvent2D>(name, run);
    return () => { this.app.input.off(name, run as (e: unknown) => void); };
  }
}
