import { App, type SceneParams } from 'easy-game-maker';
import { Sounds } from './audio/Sounds';
import { ROOMS } from './data/stages';
import { TRAINING } from './data/training';
import type { Game } from './game';
import { Controls } from './input/controls';
import { SaveStore } from './save';
import { EndingScene } from './scenes/EndingScene';
import { PlayScene } from './scenes/PlayScene';
import { TitleScene } from './scenes/TitleScene';
import { createLights } from './view/arc';
import { loadArt } from './view/art';
import { installFinish } from './view/finish';
import { Falls } from './view/Falls';
import { QUALITY } from './view/quality';
import { createCanvas, createPace, RES, VIEW } from './view/screen';

const app = new App({ canvas: createCanvas(), width: VIEW.w * RES, height: VIEW.h * RES, backgroundColor: '#05060b', targetFps: QUALITY.fps, fixedHz: 60 });

/** `#treino` and `#sala2` open a room at once, for practice and for tests. */
function direct(game: Game): SceneParams | null {
  if (location.hash === '#treino') return { game, index: 0, room: TRAINING };
  const index = Number(/^#sala(\d+)$/.exec(location.hash)?.[1] ?? 0) - 1;
  return ROOMS[index] ? { game, index } : null;
}

async function boot(): Promise<void> {
  await app.init();
  installFinish(app);
  const art = await loadArt(app);
  const save = new SaveStore();
  const sounds = new Sounds(app);
  sounds.setLevels(save.value.options);
  sounds.load().catch((error: unknown) => console.error('Some sounds could not load', error));
  const controls = new Controls(app);
  controls.bindings = save.value.bindings;
  const game: Game = { app, art, lights: createLights(app), falls: new Falls(app), sounds, controls, save, pace: createPace(app) };
  app.scenes.add('title', TitleScene);
  app.scenes.add('play', PlayScene);
  app.scenes.add('ending', EndingScene);
  const room = import.meta.env.DEV ? direct(game) : null;
  await app.scenes.go(room ? 'play' : 'title', { params: room ?? { game } });
  app.run();
  if (import.meta.env.DEV) Object.assign(window, { __app: app, __game: game });
}

boot().catch((error: unknown) => {
  console.error('The game could not start', error);
});
