import * as THREE from 'three';
import { lights, type Game, type SkyChange, type SkyRig } from 'easy-game-maker/3d';
import { chao } from './logica';
import type { Acabamento, Paleta } from './materiais';

/** As fases da técnica, acumuladas: cada uma muda uma coisa só, para dar para comparar. */
export const FASES = [
  { nome: 'Rascunho', acabamento: 'liso', detalhe: false, sol: false, nevoa: false },
  { nome: 'Modelagem', acabamento: 'liso', detalhe: true, sol: false, nevoa: false },
  { nome: 'Materiais em camadas', acabamento: 'camadas', detalhe: true, sol: false, nevoa: false },
  { nome: 'Luz do amanhecer', acabamento: 'camadas', detalhe: true, sol: true, nevoa: false },
  { nome: 'Névoa com altura', acabamento: 'camadas', detalhe: true, sol: true, nevoa: true },
  { nome: 'Texturas do fal.ai', acabamento: 'foto', detalhe: true, sol: true, nevoa: true },
] as const satisfies readonly { nome: string; acabamento: Acabamento; detalhe: boolean; sol: boolean; nevoa: boolean }[];
export type Fase = (typeof FASES)[number];
export const FASE_FINAL = FASES.length - 1;

export const NEVOA = { density: 0.062, floor: 0.9, slope: [0, -0.125] as const, height: 1.15, holes: 1, size: 15, sunlight: 0.3, color: '#40526b', far: 130, wind: [0.35, 0.03, 0.55] as const };
export const LOOK_REAL = { bloom: 0.42, grade: 0.55, vignette: 0.42, grain: 0.22 };
export const LOOK_NEUTRO = { bloom: 0, grade: 0, vignette: 0, grain: 0 };

/** O céu de cada fase do jogo, na ordem de `TURNOS`. */
interface Hora {
  readonly ceu: SkyChange;
  /** Multiplica a foto da cidade ao longe, tirada de manhã. */
  readonly foto: readonly [number, number, number];
  readonly nevoa: { readonly density: number; readonly color: string; readonly sunlight: number };
  readonly look: typeof LOOK_REAL;
  readonly nublado: number;
  readonly fundo: string;
  /** Postes acesos e lanterna no fuzil. */
  readonly escuro: boolean;
}

const HORAS: readonly Hora[] = [
  {
    ceu: { intensity: 6, elevation: 21, azimuth: 187, ambient: 1.6, colors: { zenith: '#7391b0', horizon: '#e9d3bb', ground: '#746d64', sun: '#ffb877' } },
    foto: [1.25, 1.25, 1.25], nevoa: { density: NEVOA.density, color: NEVOA.color, sunlight: NEVOA.sunlight }, look: LOOK_REAL, nublado: 2.6, fundo: '#aeb6bd', escuro: false,
  },
  {
    ceu: { intensity: 5.2, elevation: 58, azimuth: 155, ambient: 1.5, colors: { zenith: '#3f7dc0', horizon: '#c4d8e8', ground: '#8a8073', sun: '#fff0d8' } },
    foto: [0.85, 1.25, 1.75], nevoa: { density: 0.012, color: '#8ea6bd', sunlight: 0.08 }, look: { ...LOOK_REAL, bloom: 0.25, vignette: 0.3, grain: 0.15 }, nublado: 3.2, fundo: '#b9cbd8', escuro: false,
  },
  {
    ceu: { intensity: 1.3, elevation: 40, azimuth: 205, ambient: 1.25, colors: { zenith: '#0d1838', horizon: '#2a3a63', ground: '#141826', sun: '#a9bcff' } },
    foto: [0.05, 0.08, 0.17], nevoa: { density: 0.05, color: '#141d33', sunlight: 0.3 }, look: { ...LOOK_REAL, bloom: 0.6, vignette: 0.5 }, nublado: 1.1, fundo: '#3a4358', escuro: true,
  },
];

/** Onde há poste aceso à noite: a pracinha e o alto, um de cada lado. */
const POSTES_ACESOS: readonly (readonly [x: number, z: number])[] = [[4.1, -14.6], [4, -36], [-4, -52]];

export interface Luz {
  readonly ceu: SkyRig;
  readonly hora: Hora;
  aplicar(fase: Fase): void;
  /** Troca a hora do dia. Redesenha o céu, o que custa dezenas de milésimos: só com a tela escura. */
  mudarHora(n: number): void;
}

export function criarLuz(game: Game, comPostes = true): Luz {
  const { scene } = game;
  let hora = HORAS[0] as Hora;
  const ceu = lights.sky(game.engine, { preset: 'golden', ...hora.ceu, target: [0, 3, -23], area: 36, mapSize: 2048 });
  let real = { background: scene.background, environment: scene.environment };
  const cinza = new THREE.Color('#aeb6bd');
  const nublado = new THREE.HemisphereLight('#eef3f7', '#77726b', 2.6);
  scene.add(nublado);

  // A cidade ao longe é uma foto num arco; o céu dela dissolve no céu do jogo.
  const foto = new THREE.TextureLoader().load('./tex/horizonte.webp');
  foto.colorSpace = THREE.SRGBColorSpace;
  const arco = new THREE.Mesh(
    new THREE.CylinderGeometry(200, 200, 138, 48, 1, true, Math.PI - 0.95, 1.9),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { uFoto: { value: foto }, uTom: { value: new THREE.Vector3(...hora.foto) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D uFoto; uniform vec3 uTom;
void main() {
  vec3 c = texture2D(uFoto, vec2(1.0 - vUv.x, vUv.y)).rgb;
  float lado = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  gl_FragColor = vec4(c * uTom, lado * smoothstep(0.86, 0.58, vUv.y));
}`,
    }),
  );
  arco.position.set(0, 22, -30);
  arco.renderOrder = -1;
  scene.add(arco);

  const postes = new THREE.Group();
  postes.visible = false;
  for (const [x, z] of comPostes ? POSTES_ACESOS : []) {
    const y = chao(z) + 5.6;
    const lampada = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.5) }));
    const luz = new THREE.PointLight('#ff9a45', 60, 17, 1.7);
    lampada.position.set(x, y, z);
    luz.position.set(x - Math.sign(x) * 0.3, y - 0.25, z);
    postes.add(lampada, luz);
  }
  scene.add(postes);

  return {
    ceu,
    get hora() {
      return hora;
    },
    mudarHora(n): void {
      hora = HORAS[n] ?? (HORAS[0] as Hora);
      ceu.set(hora.ceu);
      real = { background: scene.background, environment: scene.environment };
      arco.material.uniforms.uTom?.value.set(...hora.foto);
      nublado.intensity = hora.nublado;
      cinza.set(hora.fundo);
      postes.visible = hora.escuro;
    },
    aplicar(fase): void {
      ceu.sun.visible = fase.sol;
      arco.visible = fase.sol;
      nublado.visible = !fase.sol;
      scene.background = fase.sol ? real.background : cinza;
      scene.environment = fase.sol ? real.environment : null;
    },
  };
}

export type Paletas = Readonly<Record<Acabamento, Paleta>>;
