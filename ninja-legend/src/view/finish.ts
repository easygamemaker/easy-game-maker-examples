import type { App } from 'easy-game-maker';
import { QUALITY } from './quality';

/** Strength of each look, 0 to 1. */
export interface Finish { chroma: number; bloom: number; focus: number; rewind: number; flash: number; danger: number }

const PARAMS = ['chroma', 'bloom', 'focus', 'rewind', 'flash', 'danger', 'time'] as const;

/** Glow, lens colour split, the cold look of the focus and the tape look of the rewind, in one pass. */
const FRAGMENT = `
  vec2 d = uv - 0.5;
  float tear = step(0.72, sin(uv.y * 9.0 + time * 7.0)) * rewind;
  uv.x += tear * 0.02 * sin(uv.y * 90.0 + time * 30.0) + rewind * 0.002 * sin(uv.y * 300.0);
  vec2 split = d * chroma * 0.035 + vec2(rewind * 0.005 + tear * 0.008, 0.0);
  vec4 base = texture(u_texture, uv);
  vec3 c = vec3(texture(u_texture, uv + split).r, base.g, texture(u_texture, uv - split).b);
  vec3 glow = vec3(0.0);
  vec2 px = 1.0 / u_resolution;
  for (int i = 0; i < ${QUALITY.glow ? 12 : 0}; i++) {
    float a = float(i) * 2.39996;
    float r = 3.0 + float(i) * 1.7;
    vec3 s = texture(u_texture, uv + vec2(cos(a), sin(a)) * r * px).rgb;
    glow += max(s - 0.74, 0.0);
  }
  c += glow * bloom * 0.19;
  float grey = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, mix(vec3(grey), c, 0.45) * vec3(0.78, 1.08, 1.12), focus);
  c = mix(c, vec3(grey) * vec3(0.8, 0.95, 1.15) + 0.04, rewind * 0.65);
  c *= 1.0 - rewind * 0.22 * step(0.5, fract(uv.y * u_resolution.y / 6.0));
  float edge = dot(d, d);
  c *= 1.0 - edge * (0.6 + focus * 0.35);
  c += vec3(0.3, 0.01, 0.04) * edge * danger;
  c = mix(c, vec3(1.0), flash);
  outColor = vec4(c, 1.0);
`;

export function installFinish(app: App): void {
  app.shaders.define({ category: 'filter', name: 'finish', params: PARAMS.map((name) => ({ name, default: 0 })), fragment: FRAGMENT });
}

export function applyFinish(app: App, look: Readonly<Finish>, time: number): void {
  app.shaders.setSceneEffects([{ shader: 'filter.finish', params: { ...look, time: time % 20 } }]);
}
