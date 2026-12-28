import type { App } from 'easy-game-maker';
import { Pace, resFor } from './pace';
import { QUALITY } from './quality';

/** Size of the stage in the units every scene uses. */
export const VIEW = { w: 1280, h: 720 } as const;
/** Canvas pixels per unit: the game starts in 1080p, or in 360p without a graphics card. Scenes read it when they open. */
export let RES = QUALITY.res;

/**
 * Canvas of the game. Everything on it is a picture, so smoothing the edges of polygons only costs time:
 * without it the light runs at 60 frames per second on integrated graphics.
 */
export function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.w * RES;
  canvas.height = VIEW.h * RES;
  // The engine asks for this same context later and gets the one made here.
  canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  document.body.append(canvas);
  return canvas;
}

/** Waits for the card by asking for one pixel. */
export function createPace(app: App): Pace {
  const pixel = new Uint8Array(4);
  return new Pace(() => {
    const { gl } = app.renderer;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  });
}

/** Makes the picture smaller when the scene that ended was too much for the card. Call it while the screen is dark. Returns whether it did. */
export function fitScreen(app: App, pace: Pace): boolean {
  const ms = pace.take();
  const res = ms === null ? RES : resFor(ms, RES);
  if (res === RES) return false;
  RES = res;
  app.resize(VIEW.w * res, VIEW.h * res);
  return true;
}
