import { VIEW } from '../sim/tuning';
import { QUALITY } from './quality';

/** Canvas pixels per unit of the stage: 1080p, or 360p on a computer without a graphics card. */
export const RES = QUALITY.res;

/** Everything on the canvas is a picture, so smoothing the edges of polygons would only cost time. */
export function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.w * RES;
  canvas.height = VIEW.h * RES;
  // The engine asks for this same context later and gets the one made here.
  canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  document.body.append(canvas);
  return canvas;
}
