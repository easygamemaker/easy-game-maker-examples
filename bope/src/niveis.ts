import * as THREE from 'three';
import { lights, type Game, type SkyRig } from 'easy-game-maker/3d';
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

export interface Luz {
  readonly ceu: SkyRig;
  aplicar(fase: Fase): void;
}

export function criarLuz(game: Game): Luz {
  const { scene } = game;
  const ceu = lights.sky(game.engine, {
    preset: 'golden',
    azimuth: 187,
    elevation: 21,
    intensity: 6,
    ambient: 1.6,
    target: [0, 3, -23],
    area: 36,
    mapSize: 2048,
    colors: { zenith: '#7391b0', horizon: '#e9d3bb', ground: '#746d64', sun: '#ffb877' },
  });
  const real = { background: scene.background, environment: scene.environment };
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
      uniforms: { uFoto: { value: foto } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D uFoto;
void main() {
  vec3 c = texture2D(uFoto, vec2(1.0 - vUv.x, vUv.y)).rgb;
  float lado = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  gl_FragColor = vec4(c * 1.25, lado * smoothstep(0.86, 0.58, vUv.y));
}`,
    }),
  );
  arco.position.set(0, 22, -30);
  arco.renderOrder = -1;
  scene.add(arco);

  return {
    ceu,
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
