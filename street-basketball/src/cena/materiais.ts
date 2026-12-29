import * as THREE from 'three';

/**
 * As superfícies em três versões: cor lisa, camadas pintadas
 * por conta (base, desgaste e sujeira, cada uma com sua altura) e foto com relevo.
 * Tudo é medido em metros do mundo: um tijolo tem 29 cm em qualquer parede.
 */

export type Superficie = 'tijolo' | 'reboco' | 'concreto' | 'chao' | 'telha' | 'porta' | 'plastico' | 'piso' | 'calcada' | 'areia' | 'asfalto';
export type Acabamento = 'liso' | 'camadas' | 'foto';

interface Receita {
  /** Lado, em metros, do quadrado que a foto cobre. */
  readonly lado: number;
  readonly cor: string;
  readonly gasto: string;
  readonly aspereza: number;
  readonly metal: number;
  /** Só as paredes de reboco recebem a tinta de cada casa. */
  readonly tinta: number;
  readonly desenho: 0 | 1 | 2 | 3;
}

const RECEITAS: Readonly<Record<Superficie, Receita>> = {
  tijolo: { lado: 2.4, cor: '#b4623f', gasto: '#96918a', aspereza: 0.92, metal: 0, tinta: 0, desenho: 1 },
  reboco: { lado: 2.4, cor: '#f0eee8', gasto: '#a3947c', aspereza: 0.88, metal: 0, tinta: 1, desenho: 0 },
  concreto: { lado: 2.4, cor: '#97928a', gasto: '#7d776e', aspereza: 0.9, metal: 0, tinta: 0, desenho: 0 },
  chao: { lado: 2.4, cor: '#6f675c', gasto: '#554e45', aspereza: 0.85, metal: 0, tinta: 0, desenho: 0 },
  piso: { lado: 2.4, cor: '#b9b7b0', gasto: '#77736b', aspereza: 0.8, metal: 0, tinta: 1, desenho: 0 },
  calcada: { lado: 3, cor: '#cfc9bd', gasto: '#8b867c', aspereza: 0.7, metal: 0, tinta: 0, desenho: 0 },
  areia: { lado: 3, cor: '#e0c79c', gasto: '#c4a878', aspereza: 0.97, metal: 0, tinta: 0, desenho: 0 },
  asfalto: { lado: 3, cor: '#45464a', gasto: '#2f3033', aspereza: 0.85, metal: 0, tinta: 0, desenho: 0 },
  telha: { lado: 2.4, cor: '#8b8f90', gasto: '#7a4526', aspereza: 0.55, metal: 0.6, tinta: 0.3, desenho: 2 },
  porta: { lado: 1.2, cor: '#f0f0f0', gasto: '#6b3d22', aspereza: 0.5, metal: 0.25, tinta: 1, desenho: 0 },
  plastico: { lado: 1.2, cor: '#ffffff', gasto: '#6d6a62', aspereza: 0.45, metal: 0, tinta: 1, desenho: 3 },
};
const COM_FOTO: readonly Superficie[] = ['tijolo', 'reboco', 'concreto', 'chao', 'telha', 'porta', 'piso', 'calcada', 'areia', 'asfalto'];

const COMUM = /* glsl */ `
varying vec3 vMundo;
varying vec3 vFace;
uniform float uLado;
uniform vec3 uGasto;
uniform float uTinta;
uniform float uMolhado;
float acaso(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + 1.0), f.x), f.y);
}
#ifdef MODESTA
float nuvem(vec2 p) { return ruido(p * 1.6) * 0.8 + 0.1; }
#else
float nuvem(vec2 p) { return ruido(p) * 0.55 + ruido(p * 2.7 + 7.0) * 0.3 + ruido(p * 7.1 + 3.0) * 0.15; }
#endif
float pisoEm(float z) { return 0.0; }
vec2 gUv; vec3 gU; vec3 gV; float gContato; float gAspereza; vec3 gRelevo;
void medir() {
  vec3 n = abs(vFace);
  if (n.y > 0.6) { gUv = vMundo.xz * vec2(1.0, -1.0); gU = vec3(1, 0, 0); gV = vec3(0, 0, -1); }
  else if (n.x > n.z) { float s = sign(vFace.x); gUv = vec2(-s * vMundo.z, vMundo.y); gU = vec3(0, 0, -s); gV = vec3(0, 1, 0); }
  else { float s = sign(vFace.z); gUv = vec2(s * vMundo.x, vMundo.y); gU = vec3(s, 0, 0); gV = vec3(0, 1, 0); }
}
// Umidade que sobe do chão e fuligem que desce: é o que prende uma casa ao lugar.
float sujeira() {
  float alto = vMundo.y - pisoEm(vMundo.z);
  float pe = abs(vFace.y) > 0.6 ? 0.0 : exp(-max(0.0, alto) * 2.6);
  return clamp(pe * (0.45 + nuvem(gUv * 1.7)), 0.0, 1.0);
}`;

const CAMADAS = /* glsl */ `
float altura(vec2 p, out float gasto, out float junta) {
  junta = 0.0;
  #if DESENHO == 1
    vec2 b = p / vec2(0.30, 0.205);
    b.x += mod(floor(b.y), 2.0) * 0.5;
    vec2 q = abs(fract(b) - 0.5);
    float borda = 0.012 * ruido(p * 40.0);
    junta = smoothstep(0.44 - borda, 0.47, max(q.x + 0.02, q.y));
    gasto = smoothstep(0.62, 0.7, nuvem(p * 2.2));
    return mix(0.6 + 0.12 * sin(p.y * 420.0) + acaso(floor(b)) * 0.2, 0.2 + ruido(p * 60.0) * 0.15, max(junta, gasto * 0.8));
  #elif DESENHO == 2
    gasto = smoothstep(0.5, 0.62, nuvem(p * vec2(1.6, 0.5)));
    return 0.5 + 0.5 * sin(p.x * 89.0) + gasto * ruido(p * 90.0) * 0.1;
  #elif DESENHO == 3
    gasto = 0.0;
    return 0.6 + ruido(p * 70.0) * 0.02;
  #else
    float base = nuvem(p * 3.0) * 0.3 + ruido(p * 46.0) * 0.1;
    gasto = smoothstep(0.66, 0.69, nuvem(p * 1.4 + 11.0) + ruido(p * 30.0) * 0.03);
    return base + 0.5 - gasto * 0.35;
  #endif
}`;

const FOTO = /* glsl */ `
uniform sampler2D uCor;
uniform sampler2D uNormal;
uniform sampler2D uDados;`;

const pintarCamadas = /* glsl */ `
  float gasto, junta, g2, j2;
  float a0 = altura(gUv, gasto, junta);
  float e = 0.004;
  float ax = altura(gUv + vec2(e, 0.0), g2, j2), ay = altura(gUv + vec2(0.0, e), g2, j2);
  float longe = smoothstep(22.0, 6.0, length(vMundo - cameraPosition));
  gRelevo = normalize(vec3((a0 - ax) * 1.6 * longe, (a0 - ay) * 1.6 * longe, 1.0));
  vec3 tinta = diffuseColor.rgb * (0.82 + 0.36 * nuvem(gUv * 0.8));
  tinta = mix(tinta, uGasto * (0.75 + 0.5 * ruido(gUv * 34.0)), max(gasto * 0.8, junta));
  gAspereza = mix(roughness, 0.95, max(gasto, junta));
  gContato = mix(0.55, 1.0, smoothstep(0.1, 0.5, a0));
  diffuseColor.rgb = tinta;`;

const pintarFoto = /* glsl */ `
  vec2 uv = gUv / uLado;
  vec3 foto = texture2D(uCor, uv).rgb;
  vec3 dados = texture2D(uDados, uv).rgb;
  // A mesma foto bem ampliada e fora do lugar quebra a repetição que o olho pega de longe.
  float largo = dot(texture2D(uCor, uv * 0.137 + 0.31).rgb, vec3(0.333));
  foto *= 0.72 + 0.62 * largo + 0.22 * (nuvem(gUv * 0.35) - 0.5);
  foto *= mix(vec3(1.0), vec3(0.72, 0.66, 0.58), uMolhado);
  float claro = dot(foto, vec3(0.3, 0.55, 0.15));
  // A tinta da casa entra só onde a foto ainda é tinta: o descascado continua cor de reboco.
  float pintado = smoothstep(0.16, 0.42, claro) * uTinta;
  diffuseColor.rgb = mix(foto, claro * diffuseColor.rgb * 1.75, pintado);
  gRelevo = texture2D(uNormal, uv).xyz * 2.0 - 1.0;
  gRelevo.xy *= 1.15;
  gAspereza = clamp(dados.g * 1.05, 0.12, 1.0);
  gContato = dados.r;
  float poca = uMolhado * smoothstep(0.5, 0.62, nuvem(gUv * 0.42 + 4.0)) * smoothstep(0.92, 0.55, dados.b);
  diffuseColor.rgb *= 1.0 - 0.5 * poca;
  gAspereza = mix(gAspereza, 0.09, poca);
  gRelevo = normalize(mix(gRelevo, vec3(0.0, 0.0, 1.0), poca * 0.85));`;

const texturas = new THREE.TextureLoader();
function foto(nome: Superficie, qual: 'cor' | 'normal' | 'dados', nitidez: number): THREE.Texture {
  const t = texturas.load(`./tex/${nome}-${qual}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = nitidez;
  if (qual === 'cor') t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function criar(nome: Superficie, acabamento: Acabamento, nitidez: number, modesta: boolean, mapa: THREE.Texture | null = null, molhado = nome === 'chao' ? 1 : 0): THREE.MeshStandardMaterial {
  const r = RECEITAS[nome];
  const material = new THREE.MeshStandardMaterial({
    color: r.cor,
    roughness: acabamento === 'liso' ? 0.9 : r.aspereza,
    metalness: acabamento === 'liso' ? 0 : r.metal,
    vertexColors: !mapa,
    map: mapa,
  });
  if (mapa) material.color.set('#ffffff');
  if (acabamento === 'liso') return material;
  const usaFoto = acabamento === 'foto' && COM_FOTO.includes(nome);
  if (usaFoto) material.color.set('#ffffff');
  const uniforms = {
    uLado: { value: r.lado },
    uGasto: { value: new THREE.Color(r.gasto) },
    uTinta: { value: r.tinta },
    uMolhado: { value: molhado },
    ...(usaFoto ? { uCor: { value: foto(nome, 'cor', nitidez) }, uNormal: { value: foto(nome, 'normal', nitidez) }, uDados: { value: foto(nome, 'dados', nitidez) } } : {}),
  };
  material.customProgramCacheKey = () => `${mapa ? 'pintado' : 'morro'}/${usaFoto ? 'foto' : `camadas${r.desenho}`}`;
  material.userData.uniformes = uniforms;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nvarying vec3 vFace;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFace = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n#define DESENHO ${r.desenho}\n${modesta ? '#define MODESTA\n' : ''}${COMUM}\n${usaFoto ? FOTO : CAMADAS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  medir();
  ${usaFoto ? pintarFoto : pintarCamadas}
  float sujo = sujeira();
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.34, 0.31, 0.27), sujo);`,
      )
      .replace('#include <roughnessmap_fragment>',
      // Tinta de quadra espalha a luz: o sol baixo não pode virar espelho.
      `float roughnessFactor = mix(${mapa ? 'mix(max(gAspereza, 0.74), gAspereza, uMolhado)' : 'gAspereza'}, 0.95, sujo * 0.6);`)
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 face = normalize(vFace);
  normal = normalize((viewMatrix * vec4(gU * gRelevo.x + gV * gRelevo.y + face * gRelevo.z, 0.0)).xyz);`,
      )
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gContato;\n  reflectedLight.indirectSpecular *= gContato;');
  };
  return material;
}

export type Paleta = Readonly<Record<Superficie, THREE.MeshStandardMaterial>>;

/** No modo leve só existe o acabamento liso, e nenhuma foto é baixada. Cada material só nasce quando alguma peça o usa. */
export function criarPaletas(nitidez: number, { leve = false, modesta = false, molhado = undefined as number | undefined } = {}): Readonly<Record<Acabamento, Paleta>> {
  const uma = (acabamento: Acabamento): Paleta => {
    const prontos = new Map<Superficie, THREE.MeshStandardMaterial>(), paleta = {} as Record<Superficie, THREE.MeshStandardMaterial>;
    for (const n of Object.keys(RECEITAS) as Superficie[]) Object.defineProperty(paleta, n, { get: () => { const m = prontos.get(n) ?? criar(n, acabamento, nitidez, modesta, null, molhado); prontos.set(n, m); return m; } });
    return paleta;
  };
  const liso = uma('liso');
  return leve ? { liso, camadas: liso, foto: liso } : { liso, camadas: uma('camadas'), foto: uma('foto') };
}
