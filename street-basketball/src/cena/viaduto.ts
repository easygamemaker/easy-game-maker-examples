/** Quadra do viaduto: noite depois da chuva, refletores, concreto grafitado e piso molhado. */
import * as THREE from 'three';
import { Obra, erguer } from './obra.ts';
import { criar, criarPaletas } from './materiais.ts';
import { criarPiso, pintura } from './quadra.ts';
import { horizonte, muroPintado, type Cenario, type Opcoes } from './arena.ts';
import { Plateia, type Lugar } from './plateia.ts';
import { sorteio } from '../jogo/quadra.ts';

const TETO = 9.6;
const REFLETORES: ReadonlyArray<readonly [number, number, number]> = [[-9, 8.1, -8.6], [9, 8.1, -8.6], [-9, 8.1, 7.6], [9, 8.1, 7.6]];

function concreto(o: Obra): void {
  o.bloco('asfalto', [0, -0.5, 0], [120, 1, 90]);
  // Tabuleiro do viaduto. Não faz sombra: a luz principal representa os refletores, que ficam abaixo dele.
  const alto = { detalhe: true };
  o.bloco('concreto', [0, TETO + 0.9, -4], [120, 0.5, 21], alto);
  for (const z of [-13, -7, -1, 5]) o.bloco('concreto', [0, TETO + 0.25, z], [120, 1.1, 0.6], alto);
  for (const z of [-14.4, 6.4]) o.bloco('concreto', [0, TETO + 1.6, z], [120, 1, 0.22], alto);
  for (const x of [-45, -17.6, 17.6, 45]) {
    for (const z of [-11.6, 5.4]) if (Math.abs(x) > 20 || z < 0) o.forma('concreto', new THREE.CylinderGeometry(0.85, 0.95, TETO, 24), [x, TETO / 2, z]);
    o.bloco('concreto', [x, TETO - 0.6, -4], [2, 1.3, 20], alto);
  }
  for (let i = 0; i < 3; i++) o.bloco('concreto', [0, 0.22 + i * 0.21, -10.1 - i * 0.85], [23, 0.44 + i * 0.42, 0.86]);
  const d = { detalhe: true }, acaso = sorteio(9);
  // Barreiras de concreto, pilhas de pneu e tambores nas pontas.
  for (const l of [-1, 1]) {
    for (const z of [-8.5, -5.6, 5.6, 8.5]) { o.bloco('concreto', [l * 16.4, 0.16, z], [0.62, 0.32, 2.6]); o.bloco('concreto', [l * 16.4, 0.58, z], [0.28, 0.56, 2.6]); }
    for (let k = 0; k < 3; k++) for (let n = 0; n < 3 - (k % 2); n++) o.forma('plastico', new THREE.TorusGeometry(0.29, 0.12, 10, 22).rotateX(Math.PI / 2), [l * (16.4 + acaso() * 0.1), 0.12 + n * 0.23, -1.6 + k * 1.5], { cor: k === 1 ? '#8fae2a' : '#1c1d1f' });
    for (const z of [2.9, 3.6]) o.forma('porta', new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), [l * 15.8, 0.44, z], { cor: z > 3 ? '#d0632a' : '#3c6a58' });
    // Canos de água descendo do tabuleiro.
    o.forma('plastico', new THREE.CylinderGeometry(0.09, 0.09, TETO, 12), [l * 17.6, TETO / 2, -10.55], { ...d, cor: '#77766f' });
  }
  for (const [x, y, z] of REFLETORES) {
    const s = Math.sign(z);
    o.forma('telha', new THREE.CylinderGeometry(0.03, 0.03, TETO - y + 0.4, 8), [x, (TETO + y) / 2 + 0.15, z], { ...d, cor: '#55585a' });
    o.bloco('plastico', [x, y + 0.06, z], [1.3, 0.34, 0.24], { cor: '#23262a', giro: [s * 0.75, 0, 0] });
  }
}

/** Vidro aceso de cada refletor, com um halo que dá para ver no ar úmido. */
function luzes(leve: boolean): THREE.Group {
  const g = new THREE.Group(), aceso = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 5.0, 4.4) });
  for (const [x, y, z] of REFLETORES) {
    const s = Math.sign(z), v = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.24), aceso);
    v.position.set(x, y - 0.03, z - s * 0.12); v.lookAt(x * 0.4, 0, 0); g.add(v);
    if (leve) continue;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 3.4, 7.6, 20, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY; varying float vF; void main() { vY = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vY; varying float vF; void main() { gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * 0.075 * vY * vY * vF * vF, 1.0); }',
    }));
    cone.position.set(x * 0.86, y - 3.7, z * 0.66); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x * 0.28, 7.4, z * 0.68).normalize()); g.add(cone);
  }
  // Clarão quente da avenida ao fundo.
  for (const [cor, forca, x, y, z] of [['#ff9a4a', 60, -24, 5, -12], ['#ff9a4a', 60, 24, 5, -12]] as const) { const l = new THREE.PointLight(cor, forca, 26, 1.8); l.position.set(x, y, z); g.add(l); }
  return g;
}

function lugares(): Lugar[] {
  const acaso = sorteio(47), r: Lugar[] = [];
  for (let i = 0; i < 3; i++) for (let x = -11; x <= 11; x += 0.85 + acaso() * 0.8) if (acaso() < 0.88 - i * 0.08) r.push({ x, y: 0.44 + i * 0.42, z: -10.1 - i * 0.85 });
  for (const l of [-1, 1]) for (let z = -6.4; z <= 6.4; z += 0.8 + acaso()) if (acaso() < 0.85) r.push({ x: l * (14.1 + acaso() * 0.9), y: 0, z });
  return r;
}

export function criarViaduto({ nitidez, leve, modesta }: Opcoes): Cenario {
  const grupo = new THREE.Group(), acabamento = leve ? 'liso' : 'foto', paletas = criarPaletas(nitidez, { leve, modesta, molhado: 0 }), paleta = paletas[acabamento];
  const chao = criar('asfalto', acabamento, nitidez, modesta, null, 1);
  const o = new Obra(); concreto(o); grupo.add(erguer(o, Object.create(paleta, { asfalto: { value: chao } }) as typeof paleta, modesta));
  grupo.add(criarPiso(criar('piso', acabamento, nitidez, modesta, pintura({ dentro: '#3a3f4a', garrafao: '#7a4fb0', fora: '#25282e', linha: '#c8f04a' }, leve ? 0.35 : modesta ? 0.75 : 1), 0.75)));
  grupo.add(muroPintado('mural-viaduto', 20, 4.6, 26, 5, -13.3, paleta.concreto, nitidez), luzes(leve));
  for (const giro of [Math.PI, 0]) grupo.add(horizonte('horizonte-viaduto', { giro, largo: 3.93, alto: 200, y: 62, claro: 0.8, some: [0.98, 0.78] }));
  const gente = new Plateia(lugares(), [0.8, 0.8, 0.82]); grupo.add(gente.malha);
  return {
    grupo, gente, look: { bloom: 0.42, grade: 0.55, vignette: 0.42, grain: 0.16 }, grade: '#4a4f58',
    ceu: { preset: 'night', intensity: 5, elevation: 60, azimuth: 24, ambient: 1.9, colors: { zenith: '#1c2a48', horizon: '#5a5a70', ground: '#54463a', sun: '#fff0d2' } },
  };
}
