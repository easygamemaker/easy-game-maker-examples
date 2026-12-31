/** O tempo da partida: cor do céu, luz, horizonte, chuva e o que fica molhado. */
import * as THREE from 'three';
import type { NomeClima } from '../jogo/sede.ts';
import { rebatida } from './atleta.ts';
import { molhado } from './molhado.ts';
import { SOL } from './sol.ts';

export interface Clima {
  ceu: string; alto: string; chao: string; ambiente: number; luz: string; forca: number; /** De onde vem a luz. Ver a regra do sinal de x em `sol.ts`. */ de: THREE.Vector3;
  /** Brilho da arquibancada, das janelas dos camarotes e dos refletores. */
  plateia: number; janelas: number; refletor: number; molhado: number; rebate: number; exposicao: number; noite: boolean; tinta: string;
}
/** O mesmo sol, vindo do outro lado: nos estádios sem cobertura ele alcança o campo inteiro. */
export const ABERTO = new THREE.Vector3(-SOL.x, SOL.y, SOL.z), ALTO = new THREE.Vector3(-14, 48, 18);
export const CLIMA: Readonly<Record<NomeClima, Clima>> = {
  dia: { ceu: '#a9cdea', alto: '#d3e2f2', chao: '#8a9670', ambiente: 2.45, luz: '#ffe6b8', forca: 4.2, de: SOL, plateia: 1, janelas: 0.55, refletor: 0, molhado: 0, rebate: 1, exposicao: 1.02, noite: false, tinta: '#ffffff' },
  noite: { ceu: '#070d1c', alto: '#b9cdf0', chao: '#50604a', ambiente: 1.5, luz: '#e6efff', forca: 3.3, de: ALTO, plateia: 0.62, janelas: 1.25, refletor: 1, molhado: 0, rebate: 1.25, exposicao: 1.06, noite: true, tinta: '#ffffff' },
  chuva: { ceu: '#39434f', alto: '#c3cedb', chao: '#5c6a60', ambiente: 2.1, luz: '#e6eefa', forca: 2.5, de: ALTO, plateia: 0.66, janelas: 1.1, refletor: 0.85, molhado: 1, rebate: 1.15, exposicao: 1, noite: false, tinta: '#737d88' },
};
/** Cor do céu refletida na água do gramado. */
export const reflexo = { value: new THREE.Color() };

const LADO = 34, ALTURA = 16;
/** Riscos de água numa caixa que anda com a câmera, e respingos no chão. Tudo se move na placa de vídeo. */
export class Chuva {
  readonly grupo = new THREE.Group(); private readonly u = { uTempo: { value: 0 }, uCentro: { value: new THREE.Vector3() }, uCor: { value: new THREE.Color('#c9d8ea') } };
  constructor(gotas: number) {
    const pos = new Float32Array(gotas * 6), ponta = new Float32Array(gotas * 2);
    for (let i = 0; i < gotas; i++) { const x = Math.random() * LADO, y = Math.random() * ALTURA, z = Math.random() * LADO; pos.set([x, y, z, x, y, z], i * 6); ponta[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ponta', new THREE.BufferAttribute(ponta, 1));
    const risco = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `
attribute float ponta; uniform float uTempo; uniform vec3 uCentro; varying float vA;
void main() {
  float ritmo = 17.0 + fract(position.x * 7.31) * 5.0; vec3 p = position; p.y -= uTempo * ritmo; p.x += uTempo * 1.6;
  p = mod(p - uCentro + vec3(${LADO / 2}.0, ${ALTURA / 2}.0, ${LADO / 2}.0), vec3(${LADO}.0, ${ALTURA}.0, ${LADO}.0)) - vec3(${LADO / 2}.0, ${ALTURA / 2}.0, ${LADO / 2}.0) + uCentro;
  float longe = length((p - uCentro).xz) / ${LADO / 2}.0; p += vec3(-0.045, 0.52, 0.0) * ponta; vA = (0.5 - 0.34 * ponta) * (1.0 - smoothstep(0.6, 1.0, longe)) * step(0.0, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`, fragmentShader: 'uniform vec3 uCor; varying float vA; void main() { gl_FragColor = vec4(uCor, vA); }' }));
    const n = Math.floor(gotas / 3), chao = new Float32Array(n * 3); for (let i = 0; i < n; i++) chao.set([Math.random() * 60, Math.random(), Math.random() * 60], i * 3);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(chao, 3));
    const respingo = new THREE.Points(h, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `
uniform float uTempo; uniform vec3 uCentro; varying float vA;
void main() {
  float vida = fract(uTempo * 3.2 + position.y), volta = floor(uTempo * 3.2 + position.y); vec2 q = position.xz + vec2(fract(sin(volta * 12.98 + position.x) * 43758.5), fract(sin(volta * 78.23 + position.z) * 24634.6)) * 60.0;
  q = mod(q - uCentro.xz + 30.0, 60.0) - 30.0 + uCentro.xz; vec4 v = viewMatrix * vec4(q.x, 0.03 + vida * 0.08, q.y, 1.0); vA = (1.0 - vida) * 0.5; gl_Position = projectionMatrix * v; gl_PointSize = clamp(projectionMatrix[1][1] * 26.0 / -v.z * (0.5 + vida), 1.0, 7.0);
}`, fragmentShader: 'uniform vec3 uCor; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCor, vA * (1.0 - smoothstep(0.25, 0.5, d))); }' }));
    for (const o of [risco, respingo]) { o.frustumCulled = false; o.renderOrder = 5; this.grupo.add(o); }
    this.grupo.visible = false;
  }
  /** `foco`: a caixa fica entre a câmera e a jogada, para a teleobjetiva da transmissão também ver as gotas. */
  passar(dt: number, camera: THREE.Vector3, foco: THREE.Vector3): void { if (!this.grupo.visible) return; this.u.uTempo.value = (this.u.uTempo.value + dt) % 600; const longe = camera.distanceTo(foco), k = Math.max(0, 1 - 13 / Math.max(longe, 13)); this.u.uCentro.value.lerpVectors(camera, foco, k); this.u.uCentro.value.y = Math.max(ALTURA / 2 - 1, this.u.uCentro.value.y); }
}

/** A paisagem em volta: um cilindro com a foto, que some no alto para dentro da cor do céu. */
export class Horizonte {
  readonly malha: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>; private readonly fotos = new Map<string, THREE.Texture>();
  constructor() { const g = new THREE.CylinderGeometry(300, 300, 150, 48, 1, true).translate(0, 38, 0); this.malha = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, fog: false })); this.malha.renderOrder = -1; this.malha.visible = false; }
  mostrar(nome: string, c: Clima): void {
    const arquivo = `${nome}-${c.noite ? 'noite' : 'dia'}`; let t = this.fotos.get(arquivo);
    if (!t) { t = new THREE.TextureLoader().load(`./tex/${arquivo}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = 4; this.fotos.set(arquivo, t); }
    this.malha.material.map = t; this.malha.material.color.set(c.tinta); this.malha.material.needsUpdate = true; this.malha.visible = true;
  }
}
/** O que o clima muda fora do estádio. */
export function mudarTempo(c: Clima, cena: THREE.Scene, renderer: THREE.WebGLRenderer, chuva: Chuva): void {
  cena.background = new THREE.Color(c.ceu); renderer.toneMappingExposure = c.exposicao; molhado.value = c.molhado; reflexo.value.set(c.ceu).lerp(new THREE.Color('#dfe9f5'), 0.35); rebatida.value = c.rebate; chuva.grupo.visible = c.molhado > 0;
}
