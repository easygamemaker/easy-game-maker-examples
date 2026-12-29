/** O que as três quadras têm em comum: horizonte fotografado, muro pintado e o contrato com o jogo. */
import * as THREE from 'three';
import type { FilmLookSettings, SkyChange } from 'easy-game-maker/3d';
import type { Plateia } from './plateia.ts';

export interface Cenario {
  readonly grupo: THREE.Group;
  readonly gente: Plateia;
  readonly look: Pick<FilmLookSettings, 'bloom' | 'grade' | 'vignette' | 'grain'>;
  readonly ceu: SkyChange;
  /** Cor do alambrado; nulo quando o fundo fica aberto. */
  readonly grade: string | null;
  readonly passar?: (dt: number) => void;
}
export interface Opcoes { nitidez: number; leve: boolean; modesta: boolean }

export function foto(nome: string, nitidez = 4): THREE.Texture {
  const t = new THREE.TextureLoader().load(`./tex/${nome}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = nitidez;
  return t;
}

export interface Fundo { giro: number; largo: number; alto: number; y: number; claro: number; /** Onde a foto some para o céu, de cima para baixo. */ some: readonly [number, number] }
export function horizonte(nome: string, f: Fundo): THREE.Mesh {
  const arco = new THREE.Mesh(new THREE.CylinderGeometry(210, 210, f.alto, 64, 1, true, f.giro - f.largo / 2, f.largo), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { uFoto: { value: foto(nome) }, uClaro: { value: f.claro }, uSome: { value: new THREE.Vector2(...f.some) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uFoto; uniform float uClaro; uniform vec2 uSome;
void main() { vec3 c = texture2D(uFoto, vec2(1.0 - vUv.x, vUv.y)).rgb; float lado = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
gl_FragColor = vec4(c * uClaro, lado * smoothstep(uSome.x, uSome.y, vUv.y)); }`,
  }));
  arco.position.y = f.y; arco.renderOrder = -1;
  return arco;
}

export function muroPintado(nome: string, l: number, a: number, muroL: number, muroA: number, z: number, material: THREE.Material, nitidez: number): THREE.Group {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(muroL, muroA, 0.3); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(72).fill(1), 3));
  const muro = new THREE.Mesh(geo, material), mural = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshStandardMaterial({ map: foto(nome, nitidez), roughness: 0.9 }));
  muro.position.set(0, muroA / 2, z); mural.position.set(0, muroA / 2 + 0.05, z + 0.16); muro.castShadow = muro.receiveShadow = mural.receiveShadow = true;
  g.add(muro, mural);
  return g;
}
