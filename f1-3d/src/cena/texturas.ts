/** Texturas em arquivo, carregadas uma vez e usadas por todos os circuitos. */
import * as THREE from 'three';
import { CLIMA } from './clima3d.ts';

export type Nome = 'asfalto' | 'asfalto-relevo' | 'asfalto-brilho' | 'grama' | 'grama-relevo' | 'folhas' | 'publico' | 'palma' | `fachada-${'noite' | 'mar'}-${0 | 1 | 2 | 3}`;
const COR: readonly Nome[] = ['asfalto', 'grama', 'folhas', 'publico', 'palma', ...([0, 1, 2, 3] as const).flatMap((k) => [`fachada-noite-${k}`, `fachada-mar-${k}`] as const)], TODAS: readonly Nome[] = [...COR, 'asfalto-relevo', 'asfalto-brilho', 'grama-relevo'];
const prontas = new Map<Nome, THREE.Texture>();
export async function carregarTexturas(): Promise<void> {
  const l = new THREE.TextureLoader();
  await Promise.all(TODAS.map(async (n) => { const t = await l.loadAsync(`./tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (COR.includes(n)) t.colorSpace = THREE.SRGBColorSpace; t.userData = { fixa: true }; prontas.set(n, t); }));
}
export const tex = (n: Nome): THREE.Texture => { const t = prontas.get(n); if (!t) throw new Error(`Textura ${n} não carregada`); return t; };

const RUIDO = `
  float sorteia(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorteia(i), sorteia(i + vec2(1, 0)), f.x), mix(sorteia(i + vec2(0, 1)), sorteia(i + vec2(1, 1)), f.x), f.y); }`;
/** Água naquele ponto (o trilho seca antes) e o quanto dela virou poça. */
const AGUA = `
  float aguaAqui(float trilho) { return uAgua * (1.0 - 0.55 * trilho * (1.0 - smoothstep(0.0, 0.2, uChuva))); }
  float poca(vec2 p, float a) { float n = ruido(p * vec2(0.16, 0.07)) * 0.62 + ruido(p * 0.43 + 9.0) * 0.38; return smoothstep(0.78 - 0.4 * a, 0.9 - 0.36 * a, n) * smoothstep(0.12, 0.45, a); }`;
/** Junta um cálculo de cor ao material, com a posição no mundo em `vMundo`: é o que esconde a repetição da textura. */
export function variar<T extends THREE.MeshStandardMaterial>(m: T, nome: string, cor: string, brilho = '', relevo = ''): T {
  m.onBeforeCompile = (x) => {
    Object.assign(x.uniforms, CLIMA);
    x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.0)).xyz;');
    x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform float uAgua, uChuva, uNuvem, uHora;${RUIDO}${AGUA}`).replace('#include <map_fragment>', `#include <map_fragment>\n{ ${cor} }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ ${brilho} }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ ${relevo} }`).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\n radiance = mix(radiance, vec3(dot(radiance, vec3(0.3, 0.5, 0.2))) * vec3(0.96, 1.0, 1.05), uNuvem * 0.85);\n#endif').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 1.0 - 0.97 * uNuvem;');
  };
  m.customProgramCacheKey = () => `variar-${nome}`; return m;
}
/** Asfalto: manchas largas, riscos ao longo da pista e mais brilho onde a borracha passou. `vColor.r` traz o trilho. */
export const asfalto = (tom: string, vao = 0): THREE.MeshStandardMaterial => variar(new THREE.MeshStandardMaterial({ map: tex('asfalto'), normalMap: tex('asfalto-relevo'), normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: tex('asfalto-brilho'), roughness: 0.95, color: tom, vertexColors: true }), `asfalto-${vao}`, `
  float mancha = ruido(vMundo.xz * 0.045) * 0.6 + ruido(vMundo.xz * 0.21) * 0.4;
  float risco = ruido(vec2(vMapUv.x * 7.0, vMapUv.y * 0.05)) * 0.6 + ruido(vec2(vMapUv.x * 23.0, vMapUv.y * 0.11)) * 0.4;
  diffuseColor.rgb *= (0.8 + 0.34 * mancha) * (0.8 + 0.4 * risco);
  ${vao ? `float luz = abs(fract(vMapUv.y * 4.0 / ${vao.toFixed(1)}) - 0.5) * 2.0; diffuseColor.rgb *= vec3(1.5, 1.42, 1.28) - vec3(1.0, 0.92, 0.74) * smoothstep(0.1, 0.95, luz);` : ''}
  float a = aguaAqui(clamp((1.0 - vColor.r) * 2.8, 0.0, 1.0)); diffuseColor.rgb *= mix(1.0, 0.46, min(1.0, a * 1.7)) * (1.0 - 0.3 * poca(vMundo.xz, a));`, `
  float mancha = ruido(vMundo.xz * 0.045); roughnessFactor = clamp(roughnessFactor * (0.62 + 0.16 * mancha + 0.24 * (vColor.r - 0.66)), 0.3, 1.0);
  float a = aguaAqui(clamp((1.0 - vColor.r) * 2.8, 0.0, 1.0)); roughnessFactor = mix(mix(roughnessFactor, 0.36 + 0.16 * mancha, min(1.0, a * 1.8)), 0.045, poca(vMundo.xz, a));`, `
  float a = aguaAqui(clamp((1.0 - vColor.r) * 2.8, 0.0, 1.0)), q = max(poca(vMundo.xz, a), 0.45 * min(1.0, a * 1.5)); normal = normalize(mix(normal, nonPerturbedNormal, q));
  // Anéis das gotas nas poças perto da câmera.
  float d = distance(vMundo, cameraPosition); if (uChuva > 0.02 && d < 22.0) { vec2 g = vMundo.xz * 3.2, i = floor(g), f = fract(g) - 0.5; float s = sorteia(i), t = fract(uHora * 1.6 + s * 7.0), r = length(f - (vec2(s, fract(s * 17.0)) - 0.5) * 0.5), o = sin((r - t * 0.5) * 42.0) * smoothstep(0.09, 0.0, abs(r - t * 0.5)) * (1.0 - t) * step(s, uChuva); normal = normalize(normal + vec3(f.x, 0.0, f.y) * o * 0.9 * q * (1.0 - d / 22.0)); }`);
/** Grama: `corte` desenha as faixas do cortador ao longo da pista; sem ele, é a do morro, mais seca nas partes altas. */
export const grama = (tom: string, corte: boolean): THREE.MeshStandardMaterial => variar(new THREE.MeshStandardMaterial({ map: tex('grama'), normalMap: tex('grama-relevo'), roughness: 1, color: tom, envMapIntensity: 0.55 }), `grama-${corte}`, `
  float larga = ruido(vMundo.xz * 0.013) * 0.6 + ruido(vMundo.xz * 0.07) * 0.4, longe = smoothstep(30.0, 170.0, distance(vMundo, cameraPosition));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.135, 0.022) * diffuse * 1.15, longe * 0.75);
  diffuseColor.rgb *= mix(vec3(0.78, 0.86, 0.7), vec3(1.28, 1.14, 0.95), larga) * (1.0 - 0.24 * uAgua);
  ${corte ? 'diffuseColor.rgb *= 0.86 + 0.28 * smoothstep(0.42, 0.58, abs(fract(vMapUv.y * 3.0 / 16.0) - 0.5) * 2.0);' : 'float faixa = sin(vMundo.y * 1.35 + ruido(vMundo.xz * 0.02) * 3.0); diffuseColor.rgb *= 1.0 + 0.1 * faixa * smoothstep(1.0, 4.0, vMundo.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.1, 0.75), smoothstep(30.0, 95.0, vMundo.y) * 0.6);'}`);
