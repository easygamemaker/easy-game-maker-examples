import type { App } from 'easy-game-maker';
import type { Sounds } from './audio/Sounds';
import type { Controls } from './input/controls';
import type { SaveStore } from './save';
import type { Lights } from './view/arc';
import type { Art } from './view/art';
import type { Falls } from './view/Falls';
import type { Pace } from './view/pace';

/** What every scene shares. */
export interface Game {
  readonly app: App;
  readonly art: Art;
  readonly lights: Lights;
  readonly falls: Falls;
  readonly sounds: Sounds;
  readonly controls: Controls;
  readonly save: SaveStore;
  readonly pace: Pace;
}
