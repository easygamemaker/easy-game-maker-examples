/** Veste os corpos com as cores de cada clube, a partir do mapa de peças que saiu das cores de marcação. */
import * as THREE from 'three';
import { molhado } from './molhado.ts';

/** Imagens de um corpo: cor da pele, relevo, dados (R pele, G aspereza, B dobras do pano) e peças do uniforme. */
export interface Mapas { cor: THREE.Texture; normal: THREE.Texture; dados: THREE.Texture; kit: THREE.Texture }
export interface Kit { camisa: string; detalhe: string; calcao: string; meiao: string; num: number; /** Clareia ou escurece a pele. */ tom?: number; /** Tinta do cabelo, ou nulo para a cor do próprio corpo. */ cabelo?: string | null }

let algarismos: THREE.CanvasTexture | null = null;
/** Os dez algarismos lado a lado, brancos no preto. */
function texturaDosAlgarismos(): THREE.CanvasTexture {
  if (algarismos) return algarismos;
  const c = document.createElement('canvas'); c.width = 1280; c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 128); x.fillStyle = '#fff'; x.font = '900 128px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) x.fillText(String(i), i * 128 + 64, 70, 120);
  algarismos = new THREE.CanvasTexture(c); algarismos.anisotropy = 4; algarismos.userData.compartilhada = true; return algarismos;
}

export const DECLARA_KIT = `
uniform vec3 uCamisa; uniform vec3 uDetalhe; uniform vec3 uCalcao; uniform vec3 uMeiao; uniform float uNumero; uniform sampler2D uAlgarismos; uniform sampler2D uKit; uniform float uTom; uniform vec4 uCabelo; uniform float uMolhado;
/** Quem repete um corpo ganha outro tom de pele e outro cabelo. Olhos, boca e chuteira ficam como estão. */
vec3 pessoa(vec3 base, float pele, vec3 corpo, float altura) {
  float h = corpo.y / altura, cabeca = max(smoothstep(0.952, 0.966, h), smoothstep(0.02, -0.005, corpo.z) * smoothstep(0.885, 0.9, h)) * (1.0 - smoothstep(0.25, 0.6, pele));
  vec3 cor = base * mix(1.0, uTom, smoothstep(0.2, 0.6, pele)); return mix(cor, uCabelo.rgb * (0.45 + min(dot(base, vec3(0.3, 0.5, 0.2)) * 3.0, 1.0)), cabeca * uCabelo.a);
}
float algarismo(vec2 p, float n) { if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0; return texture2D(uAlgarismos, vec2((n + 0.12 + p.x * 0.76) / 10.0, p.y)).r; }
/** Veste o ponto com as cores do clube. Em kit: camisa no vermelho, calção no verde, meião no azul, detalhe no vermelho com azul. Devolve a cor e, em w, quanto é tecido. */
vec4 uniforme(vec3 base, vec3 kit, float dobra, vec3 corpo, vec3 lado, float altura) {
  float h = corpo.y / altura, detalhe = min(kit.r, kit.b), camisa = kit.r - detalhe, meiao = kit.b - detalhe, soma = camisa + detalhe + kit.g + meiao;
  if (soma < 0.02) return vec4(base, 0.0);
  float n = 0.0;
  if (camisa > 0.3 && h > 0.6 && abs(corpo.x) < altura * 0.1 && abs(lado.z) > 0.3) {
    float dezena = floor(uNumero / 10.0), um = mod(uNumero, 10.0), px = (lado.z < 0.0 ? -corpo.x : corpo.x) / altura;
    vec2 q = lado.z < 0.0 ? vec2(px / 0.058, (h - 0.655) / 0.105) : vec2((px - 0.032) / 0.024, (h - 0.725) / 0.042);
    n = dezena > 0.5 ? max(algarismo(vec2(q.x + 1.0, q.y), dezena), algarismo(q, um)) : algarismo(vec2(q.x + 0.5, q.y), um);
  }
  vec3 cor = (mix(uCamisa, uDetalhe, n) * camisa + uDetalhe * detalhe + uCalcao * kit.g + uMeiao * meiao) / soma;
  cor *= 1.0 - 0.2 * uMolhado; // Pano encharcado escurece.
  return vec4(mix(base, cor * min(dobra * 2.0, 1.35), min(soma * 1.15, 1.0)), min(soma, 1.0));
}
`;
const linear = (c: string): THREE.Color => new THREE.Color(c);
export const uniformesDoKit = (k: Kit): Record<string, THREE.IUniform> => ({
  uCamisa: { value: linear(k.camisa) }, uDetalhe: { value: linear(k.detalhe) }, uCalcao: { value: linear(k.calcao) }, uMeiao: { value: linear(k.meiao) },
  uTom: { value: k.tom ?? 1 }, uCabelo: { value: k.cabelo ? ((c: THREE.Color) => new THREE.Vector4(c.r, c.g, c.b, 1))(linear(k.cabelo)) : new THREE.Vector4(0, 0, 0, 0) }, uMolhado: molhado,
  uNumero: { value: k.num }, uAlgarismos: { value: texturaDosAlgarismos() },
});

/** Versão barata, para computadores sem placa de vídeo e para os corpos distantes. */
export function vestirSimples(mapas: Mapas, altura: number, k: Kit): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ map: mapas.cor }), uniforms = { ...uniformesDoKit(k), uKit: { value: mapas.kit }, uMascara: { value: mapas.dados }, uAltura: { value: altura } };
  mat.customProgramCacheKey = () => 'atleta-simples';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCorpo; varying vec3 vLado;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorpo = position; vLado = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCorpo; varying vec3 vLado; uniform sampler2D uMascara; uniform float uAltura;${DECLARA_KIT}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = uniforme(pessoa(diffuseColor.rgb, texture2D(uMascara, vMapUv).r, vCorpo, uAltura), texture2D(uKit, vMapUv).rgb, texture2D(uMascara, vMapUv).b, vCorpo, normalize(vLado), uAltura).rgb;');
  };
  return mat;
}
