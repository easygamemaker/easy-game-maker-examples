import { App } from 'easy-game-maker';
import { Sounds } from './audio/Sounds';
import { Game } from './game';
import { load } from './save';
import { DiveScene } from './scenes/DiveScene';
import { EndingScene } from './scenes/EndingScene';
import { LoadingScene } from './scenes/LoadingScene';
import { MapScene } from './scenes/MapScene';
import { MovieScene } from './scenes/MovieScene';
import { PlayScene } from './scenes/PlayScene';
import { TitleScene } from './scenes/TitleScene';
import { VIEW } from './sim/tuning';
import { Cast } from './view/Cast';
import { QUALITY } from './view/quality';
import { createCanvas, RES } from './view/screen';
import { Ui } from './view/Ui';

const app = new App({ canvas: createCanvas(), width: VIEW.w * RES, height: VIEW.h * RES, backgroundColor: '#14210f', targetFps: QUALITY.fps, fixedHz: 60 });

/** A soft round spot of one colour. */
function spot(name: string, colour: string, strength: number): ReturnType<typeof app.renderer.uploadTexture> {
  const canvas = new OffscreenCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, `rgba(${colour},${strength})`);
  g.addColorStop(0.55, `rgba(${colour},${strength / 2})`);
  g.addColorStop(1, `rgba(${colour},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return app.renderer.uploadTexture(name, canvas.transferToImageBitmap());
}

/** A shiny drop of orange juice, the piece of the rings. */
function drop(): ReturnType<typeof app.renderer.uploadTexture> {
  const canvas = new OffscreenCanvas(96, 96);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const g = ctx.createRadialGradient(36, 32, 4, 48, 48, 44);
  for (const [at, colour] of [[0, '#fff6cf'], [0.25, '#ffd24a'], [0.7, '#ff9412'], [1, '#c94f00']] as const) g.addColorStop(at, colour);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(48, 48, 44, 0, Math.PI * 2);
  ctx.fill();
  return app.renderer.uploadTexture('gota', canvas.transferToImageBitmap());
}

async function boot(): Promise<void> {
  await app.init();
  app.audio.pauseWhenHidden = true;
  const image = (name: string): ReturnType<typeof app.assets.loadImageFromUrl> => app.assets.loadImageFromUrl(`art/${name}.webp`);
  const [sheet, cover, won, lost, sling] = await Promise.all([image('ui'), image('capa-inicio'), image('fim-vitoria'), image('fim-derrota'), image('estilingue')]);
  const sounds = new Sounds(app);
  sounds.load().catch((error: unknown) => console.error('Some sounds could not load', error));
  const game = new Game(app, { cover, won, lost, sling, shadow: spot('shadow', '6,14,4', 0.8), flash: spot('flash', '255,236,170', 1), ball: drop() }, new Cast(app), new Ui(sheet), sounds, load());
  app.scenes.add('title', TitleScene);
  app.scenes.add('map', MapScene);
  app.scenes.add('loading', LoadingScene);
  app.scenes.add('play', PlayScene);
  app.scenes.add('movie', MovieScene);
  app.scenes.add('dive', DiveScene);
  app.scenes.add('ending', EndingScene);
  await app.scenes.go('title', { params: { game } });
  app.run();
  if (import.meta.env.DEV) Object.assign(window, { __app: app });
}

boot().catch((error: unknown) => { console.error('The game could not start', error); });
