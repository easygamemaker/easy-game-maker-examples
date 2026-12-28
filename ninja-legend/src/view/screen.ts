import { QUALITY } from './quality';

/** Size of the stage in the units every scene uses. */
export const VIEW = { w: 1280, h: 720 } as const;
/** Canvas pixels per unit: the game is drawn in 1080p, or in 360p without a graphics card. */
export const RES = QUALITY.res;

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
