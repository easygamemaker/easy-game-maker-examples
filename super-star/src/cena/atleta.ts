/** Pele, tecido e cabelo dos atletas: luz que entra na pele, suor, poros, trama do uniforme e sombra de contato. */
import * as THREE from 'three';
import { DECLARA_KIT, uniformesDoKit, type Kit } from './uniforme.ts';

/** Lado do desenho repetido, em pontos. */
const LADO = 256;
/** Relevo miúdo que se repete: poros no vermelho, trama furadinha no verde, manchas largas no azul. */
export function relevoMiudo(): Uint8Array {
  const n = LADO * LADO, dados = new Uint8Array(n * 4), acaso = (i: number): number => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const ruido = (x: number, y: number, vezes: number): number => {
    const u = (x / LADO) * vezes, w = (y / LADO) * vezes, i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), em = (p: number, q: number): number => acaso((p % vezes) + (q % vezes) * 57 + vezes * 131);
    return (em(i, j) * (1 - a) + em(i + 1, j) * a) * (1 - b) + (em(i, j + 1) * (1 - a) + em(i + 1, j + 1) * a) * b;
  };
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const k = (y * LADO + x) * 4, poro = ruido(x, y, 64) * 0.55 + ruido(x, y, 32) * 0.3 + ruido(x, y, 128) * 0.15;
    // Furos em fileiras alternadas, como na malha esportiva: 16 por lado.
    const fila = Math.floor(y / 16), cx = ((x + (fila % 2) * 8) % 16) - 7.5, cy = (y % 16) - 7.5, furo = Math.min(1, Math.max(0, (Math.hypot(cx, cy * 1.15) - 2.4) / 2.6));
    dados[k] = 255 * poro; dados[k + 1] = 255 * (furo * 0.85 + ruido(x, y, 128) * 0.15); dados[k + 2] = 255 * (ruido(x, y, 4) * 0.55 + ruido(x, y, 9) * 0.3 + ruido(x, y, 19) * 0.15); dados[k + 3] = 255;
  }
  return dados;
}
let miudo: THREE.DataTexture | null = null;
function texturaMiuda(): THREE.DataTexture {
  if (miudo) return miudo;
  miudo = new THREE.DataTexture(relevoMiudo(), LADO, LADO, THREE.RGBAFormat);
  miudo.wrapS = miudo.wrapT = THREE.RepeatWrapping; miudo.minFilter = THREE.LinearMipmapLinearFilter; miudo.magFilter = THREE.LinearFilter; miudo.generateMipmaps = true; miudo.anisotropy = 4; miudo.needsUpdate = true;
  // Serve a todos os atletas: quem sai de quadra não pode levá-la da memória.
  miudo.userData.compartilhada = true;
  return miudo;
}

/** Luz rebatida a mais nos atletas: à noite, o rosto contra os refletores não pode sumir. */
export const rebatida = { value: 1 };

const DECLARA = `
varying vec3 vCorpo; varying vec3 vLado; varying float vCeu;
uniform sampler2D uMiudo; uniform float uAltura; uniform float uRebatida;
float gPele = 0.0;
/** Lê o desenho miúdo nos três planos do corpo parado, para ele acompanhar a pele quando o atleta se mexe. */
vec3 miudo(float vezes) {
  vec3 p = vCorpo * vezes, w = pow(abs(normalize(vLado)), vec3(4.0)); w /= w.x + w.y + w.z;
  return texture2D(uMiudo, p.zy).rgb * w.x + texture2D(uMiudo, p.xz).rgb * w.y + texture2D(uMiudo, p.xy).rgb * w.z;
}
/** Inclina a normal pela altura medida entre pontos vizinhos da tela. */
vec3 inclinar(vec3 n, float altura, vec3 lugar) {
  vec3 sx = dFdx(lugar), sy = dFdy(lugar), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(altura) * r1 + dFdy(altura) * r2));
}
`;
const RETA = 'vec3 irradiance = dotNL * directLight.color;', DIFUSA = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );';
/** A luz passa da borda da sombra dentro da pele, e o vermelho vai mais longe. */
export function luzNaPele(trecho: string): string {
  if (!trecho.includes(RETA) || !trecho.includes(DIFUSA)) throw new Error('o three mudou a conta da luz direta');
  return trecho.replace(DIFUSA, `vec3 abre = gPele * vec3( 0.27, 0.12, 0.07 );
	vec3 dentro = clamp( ( dot( geometryNormal, directLight.direction ) + abre ) / ( ( 1.0 + abre ) * ( 1.0 + abre ) ), 0.0, 1.0 );
	reflectedLight.directDiffuse += mix( irradiance, dentro * directLight.color, gPele ) * BRDF_Lambert( material.diffuseContribution );`);
}

/** Troca o material de plástico do gerador pelo de pele e tecido. O mapa de aspereza traz a pele no vermelho. */
export function vestir(malha: THREE.SkinnedMesh, kit: Kit, pecas: THREE.Texture): void {
  const mat = malha.material as THREE.MeshStandardMaterial;
  if (mat.map) mat.map.anisotropy = 4;
  mat.metalness = 0; mat.metalnessMap = null; mat.roughness = 1; mat.envMapIntensity = 0.9;
  malha.geometry.computeBoundingBox();
  const uniforms = { ...uniformesDoKit(kit), uKit: { value: pecas }, uRebatida: rebatida, uMiudo: { value: texturaMiuda() }, uAltura: { value: malha.geometry.boundingBox?.max.y ?? 1.8 } };
  mat.customProgramCacheKey = () => 'atleta-kit';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _ceu;\nvarying vec3 vCorpo; varying vec3 vLado; varying float vCeu;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorpo = position; vLado = normal; vCeu = _ceu;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${DECLARA}${DECLARA_KIT}`)
      .replace('#include <lights_physical_pars_fragment>', luzNaPele(THREE.ShaderChunk.lights_physical_pars_fragment))
      .replace('#include <roughnessmap_fragment>', `vec4 dado = texture2D( roughnessMap, vRoughnessMapUv );
  gPele = dado.r;
  float roughnessFactor = dado.g, alto = vCorpo.y / uAltura;
  diffuseColor.rgb = pessoa( diffuseColor.rgb, gPele, vCorpo, uAltura );
  vec4 veste = uniforme( diffuseColor.rgb, texture2D( uKit, vRoughnessMapUv ).rgb, dado.b, vCorpo, normalize( vLado ), uAltura ); diffuseColor.rgb = veste.rgb; gPele *= 1.0 - veste.w; roughnessFactor = mix( roughnessFactor, 0.78, veste.w );
  vec3 largo = miudo( 2.6 ), fino = miudo( 17.0 );
  float pano = veste.w;
  // De longe cada furo é menor que um ponto da tela e viraria ondas.
  float furos = 17.0 * 16.0 * max( length( dFdx( vCorpo ) ), length( dFdy( vCorpo ) ) ), trama = pano * ( 1.0 - smoothstep( 0.22, 0.55, furos ) );
  // Suor em manchas, mais forte na testa, no pescoço e nos ombros.
  float suor = gPele * smoothstep( 0.5, 0.72, largo.b + smoothstep( 0.72, 0.95, alto ) * 0.12 );
  roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.72, uMolhado );
  roughnessFactor = mix( roughnessFactor, roughnessFactor - suor * 0.17 + ( fino.r - 0.5 ) * 0.22, gPele );
  // Pele nunca tem uma cor só: manchas avermelhadas largas e variação miúda.
  diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.0 + ( largo.b - 0.5 ) * 0.16, 1.0 - ( largo.b - 0.5 ) * 0.1, 1.0 - ( largo.b - 0.5 ) * 0.12 ) * ( 0.94 + fino.r * 0.12 ), gPele );
  diffuseColor.rgb *= 1.0 - trama * ( 1.0 - fino.g ) * 0.3;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = inclinar( normal, fino.r * gPele * 0.0005 + fino.g * trama * 0.0014, - vViewPosition );`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  material.specularColor = material.specularColorBlended = vec3( mix( 0.03, 0.028, gPele ) );
  material.specularF90 = mix( 0.35, 0.6, gPele );`)
      .replace('#include <aomap_fragment>', `float toca = mix( 1.0, vCeu, 0.85 );
  // Na pele, a sombra de contato puxa para o vermelho em vez do cinza.
  reflectedLight.indirectDiffuse *= pow( vec3( toca ), mix( vec3( 1.0 ), vec3( 0.75, 1.05, 1.12 ), gPele ) ) * uRebatida;
  reflectedLight.indirectSpecular *= toca * toca;
  reflectedLight.directDiffuse *= mix( 1.0, toca, 0.35 );
  reflectedLight.directSpecular *= toca;
  // Penugem do tecido: a borda do pano clareia de leve contra a luz.
  float beira = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
  reflectedLight.indirectDiffuse *= 1.0 + beira * pano * 0.45;`);
  };
  mat.needsUpdate = true;
}
