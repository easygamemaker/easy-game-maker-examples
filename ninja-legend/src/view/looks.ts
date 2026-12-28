import type { Place } from '../data/stages';
import type { ArtName } from './art';

type Rgba = readonly [number, number, number, number];

/** How a place looks: its far picture, what its walls are made of and the colour of its light. */
export interface Look {
  /** Size of the far picture on screen, how much it is darkened and how many times it repeats. */
  readonly far: { readonly w: number; readonly h: number; readonly y: number; readonly times: number; readonly tint: Rgba };
  readonly ambient: readonly [string, number];
  /** Colour and strength of the lamps. */
  readonly lamp: readonly [string, number];
  /** Pieces that fill walls, thin walls, the edge of floors and the platforms one can drop through. */
  readonly wall: { readonly name: ArtName; readonly w: number; readonly h: number; readonly tint: Rgba };
  readonly post: ArtName;
  readonly edge: { readonly name: ArtName; readonly h: number; readonly every: number } | null;
  readonly shelf: { readonly name: ArtName; readonly h: number; readonly drop: number };
  readonly hide: ArtName;
  readonly floor: string;
  readonly rain: boolean;
}

export const LOOKS: Readonly<Record<Place, Look>> = {
  rooftops: {
    far: { w: 1840, h: 760, y: -30, times: 2, tint: [1.12, 1.12, 1.2, 1] },
    ambient: ['#5d74b4', 0.6], lamp: ['#ffb870', 1.55],
    wall: { name: 'bricks', w: 54, h: 130, tint: [0.42, 0.44, 0.62, 1] },
    post: 'column', edge: { name: 'roof', h: 36, every: 122 }, shelf: { name: 'plank', h: 58, drop: 10 }, hide: 'crates', floor: '#272c44', rain: true,
  },
  market: {
    far: { w: 1712, h: 560, y: -22, times: 1, tint: [0.92, 0.88, 1.05, 1] },
    ambient: ['#8a7cc0', 0.74], lamp: ['#ffb060', 1.4],
    wall: { name: 'market-wall', w: 118, h: 118, tint: [0.8, 0.7, 0.86, 1] },
    post: 'column', edge: null, shelf: { name: 'market-shelf', h: 38, drop: 36 }, hide: 'market-hide', floor: '#30243a', rain: false,
  },
  subway: {
    far: { w: 1971, h: 560, y: -22, times: 1, tint: [0.5, 0.56, 0.62, 1] },
    ambient: ['#7ea6b2', 0.74], lamp: ['#dff0ff', 1],
    wall: { name: 'subway-wall', w: 118, h: 118, tint: [0.62, 0.68, 0.74, 1] },
    post: 'subway-column', edge: { name: 'subway-shelf', h: 28, every: 170 }, shelf: { name: 'subway-shelf', h: 26, drop: 22 }, hide: 'subway-hide', floor: '#1d2a30', rain: false,
  },
  tower: {
    far: { w: 1962, h: 560, y: -22, times: 1, tint: [0.56, 0.6, 0.72, 1] },
    ambient: ['#7690c4', 0.74], lamp: ['#ffe2b8', 1.05],
    wall: { name: 'tower-wall', w: 118, h: 118, tint: [0.95, 1, 1.2, 1] },
    post: 'tower-column', edge: { name: 'tower-shelf', h: 20, every: 190 }, shelf: { name: 'tower-shelf', h: 20, drop: 18 }, hide: 'tower-hide', floor: '#161c2c', rain: false,
  },
  summit: {
    far: { w: 1643, h: 560, y: -22, times: 1, tint: [0.86, 0.84, 0.98, 1] },
    ambient: ['#8d98d4', 0.86], lamp: ['#ffd9a8', 0.9],
    wall: { name: 'tower-wall', w: 118, h: 118, tint: [0.62, 0.66, 0.9, 1] },
    post: 'tower-column', edge: { name: 'tower-shelf', h: 20, every: 190 }, shelf: { name: 'tower-shelf', h: 20, drop: 18 }, hide: 'tower-hide', floor: '#12162a', rain: false,
  },
};
