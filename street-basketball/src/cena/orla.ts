/** Quadra da orla: meio-dia, calçadão de pedra, areia, coqueiros e o mar. */
import * as THREE from 'three';
import { Obra, erguer } from './obra.ts';
import { criar, criarPaletas } from './materiais.ts';
import { criarPiso, pintura } from './quadra.ts';
import { horizonte, type Cenario, type Opcoes } from './arena.ts';
import { Plateia, type Lugar } from './plateia.ts';
import { sorteio } from '../jogo/quadra.ts';

const AREIA_ATE = -46;

function calcadao(o: Obra): void {
  o.bloco('calcada', [0, -0.5, 3], [90, 1, 36]);
  o.bloco('areia', [0, -1.15, -32], [220, 1, 36]);
  // Mureta baixa, com degraus de concreto para quem assiste.
  for (let i = 0; i < 2; i++) o.bloco('concreto', [0, 0.2 + i * 0.2, -10 - i * 0.85], [22, 0.4 + i * 0.4, 0.86]);
  o.bloco('concreto', [0, -0.1, -15], [90, 0.8, 0.35]);
  for (const l of [-1, 1]) {
    quiosque(o, l * 20.5, -8.5, l > 0 ? '#e0a63a' : '#d5604a');
    // Bancos e canteiros nas pontas.
    for (const z of [-3.4, 3.4]) { o.bloco('concreto', [l * 16.6, 0.22, z], [0.5, 0.44, 2.4]); o.bloco('porta', [l * 16.6, 0.47, z], [0.56, 0.06, 2.5], { cor: '#8a6a46' }); }
    for (const z of [-12.4, 0, 9]) { o.forma('concreto', new THREE.CylinderGeometry(0.95, 0.85, 0.42, 20), [l * 19.2, 0.21, z]); o.forma('areia', new THREE.CylinderGeometry(0.82, 0.82, 0.04, 20), [l * 19.2, 0.43, z]); }
  }
  for (const x of [-26, -9, 9, 26]) poste(o, x, -13.6);
  const acaso = sorteio(21), cores = ['#d8433b', '#f0c23c', '#f4f0e6', '#2f7fae', '#3e9b78'];
  for (let i = 0; i < 26; i++) guardaSol(o, -46 + i * 3.7 + acaso() * 2, -20 - acaso() * 17, cores[Math.floor(acaso() * cores.length)]!, acaso);
}

function poste(o: Obra, x: number, z: number): void {
  o.forma('concreto', new THREE.CylinderGeometry(0.07, 0.13, 8.4, 12), [x, 4.2, z]);
  o.forma('plastico', new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), [x, 8.2, z + 0.9], { cor: '#cfd3d2', giro: [1.35, 0, 0] });
  o.bloco('plastico', [x, 8.42, z + 1.95], [0.26, 0.1, 0.7], { cor: '#e6e8e6' });
}

function quiosque(o: Obra, x: number, z: number, cor: string): void {
  const d = { detalhe: true };
  o.bloco('reboco', [x, 0.55, z], [4.4, 1.1, 2.8], { cor }); o.bloco('concreto', [x, 1.14, z], [4.7, 0.08, 3.1]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) o.forma('porta', new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10), [x + a * 2.05, 2.05, z + b * 1.25], { cor: '#efe6d2' });
  o.bloco('reboco', [x, 2.02, z - 1.1], [4.0, 1.7, 0.12], { cor: '#efe6d2' });
  // Cobertura de quatro águas, em palha.
  o.forma('reboco', new THREE.ConeGeometry(3.9, 1.25, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.86), [x, 3.6, z], { cor: '#a98654' });
  for (let i = 0; i < 5; i++) { const c = ['#4f8a3c', '#d9a42a', '#c9542f'][i % 3]!; o.forma('plastico', new THREE.SphereGeometry(0.13, 12, 9), [x - 1.4 + i * 0.7, 1.3, z + 1.1], { ...d, cor: c }); }
}

function guardaSol(o: Obra, x: number, z: number, cor: string, acaso: () => number): void {
  const t = (acaso() - 0.5) * 0.3, y = -0.65;
  o.forma('plastico', new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6), [x, y + 1.05, z], { cor: '#e8e6df', giro: [t, 0, t] });
  o.forma('plastico', new THREE.ConeGeometry(1.15, 0.42, 12, 1, true), [x + t * -1.0, y + 2.05, z + t], { cor, giro: [t, 0, t] });
  o.forma('plastico', new THREE.ConeGeometry(1.13, 0.4, 12, 1, true).scale(-1, 1, 1), [x + t * -1.0, y + 2.04, z + t], { cor, giro: [t, 0, t] });
  if (acaso() < 0.6) { o.bloco('plastico', [x + 0.8, y + 0.25, z + 0.3], [0.5, 0.06, 0.55], { cor, detalhe: true }); o.bloco('plastico', [x + 0.8, y + 0.52, z + 0.02], [0.5, 0.55, 0.06], { cor, detalhe: true, giro: [-0.25, 0, 0] }); }
}

/** Uma folha de coqueiro vista de cima, com os folíolos recortados. */
function folha(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d')!, acaso = sorteio(3);
  g.lineCap = 'round';
  for (let i = 0; i < 62; i++) for (const s of [-1, 1]) {
    const u = i / 62, x = 14 + u * 470, l = 122 * Math.sin(Math.PI * Math.min(1, u * 0.88 + 0.14)) * (0.85 + acaso() * 0.15), v = 70 + acaso() * 55;
    g.strokeStyle = `rgb(${v * 0.62 + u * 30},${v},${v * 0.32})`; g.lineWidth = 4.4 - u * 1.4;
    g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 14, 128 + s * l * 0.5, x + 34, 128 + s * l); g.stroke();
  }
  g.strokeStyle = '#8f8a4c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 128); g.lineTo(500, 128); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function coqueiros(lugares: readonly (readonly [number, number, number])[], leve: boolean, balanco: { value: number }): THREE.Group {
  const grupo = new THREE.Group(), acaso = sorteio(13), troncos: THREE.TubeGeometry[] = [], base = new THREE.PlaneGeometry(3.5, 1.35, 8, 2).translate(1.75, 0, 0).rotateX(-Math.PI / 2), p = base.getAttribute('position');
  // A folha arqueia com o peso e dobra em calha ao longo do talo.
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, x * 0.34 - x * x * 0.19 - Math.abs(z) * 0.42); p.setX(i, x * (1 - x * 0.03)); }
  base.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ map: folha(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.62 });
  material.onBeforeCompile = (s) => { s.uniforms.uTempo = balanco; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTempo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fase = instanceMatrix[3][0] * 1.7 + instanceMatrix[0][0] * 4.0; transformed.y += sin(uTempo * 1.5 + fase) * 0.05 * position.x; transformed.z += sin(uTempo * 1.1 + fase) * 0.04 * position.x;'); };
  const FOLHAS = 17, folhas = new THREE.InstancedMesh(base, material, lugares.length * FOLHAS), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  lugares.forEach(([x, y, z], i) => {
    const alto = 6.2 + acaso() * 2.8, dx = (acaso() - 0.5) * 2.2, dz = (acaso() - 0.5) * 1.2;
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, z), new THREE.Vector3(x + dx * 0.15, y + alto * 0.55, z + dz * 0.15), new THREE.Vector3(x + dx, y + alto, z + dz));
    troncos.push(new THREE.TubeGeometry(curva, 14, 0.15, 9));
    for (let f = 0; f < FOLHAS; f++) { const a = (f / FOLHAS) * Math.PI * 2 * 2.618, cai = 0.5 - (f / FOLHAS) * 1.25; m.compose(new THREE.Vector3(x + dx, y + alto, z + dz), q.setFromEuler(e.set(0, a, cai, 'YXZ')), new THREE.Vector3().setScalar(0.85 + acaso() * 0.3)); folhas.setMatrixAt(i * FOLHAS + f, m); }
  });
  const casca = new THREE.MeshStandardMaterial({ color: '#9a8468', roughness: 0.95 });
  casca.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.72 + 0.4 * smoothstep(0.1, 0.5, abs(fract(vAlto * 7.0) - 0.5));'); };
  for (const t of troncos) { const tronco = new THREE.Mesh(t, casca); tronco.castShadow = !leve; tronco.receiveShadow = true; grupo.add(tronco); }
  folhas.castShadow = !leve; folhas.frustumCulled = false; grupo.add(folhas);
  return grupo;
}

function mar(tempo: { value: number }): THREE.Mesh {
  const g = new THREE.PlaneGeometry(420, 170, 1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, uniforms: { uTempo: tempo },
    vertexShader: 'varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 vP; uniform float uTempo;
float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
void main() {
  // Distância da beira, com a onda avançando e recuando na areia.
  float beira = ${AREIA_ATE.toFixed(1)} + 9.0 + sin(vP.x * 0.05) * 1.6 + r(vec2(vP.x * 0.22, 1.0)) * 1.4 + sin(uTempo * 0.55) * 1.1, d = beira - vP.z;
  if (d < 0.0) discard;
  float o = r(vec2(vP.x * 0.35, vP.z * 1.3 + uTempo * 0.8)) * 0.6 + r(vec2(vP.x * 0.9 + uTempo * 0.3, vP.z * 3.1)) * 0.4;
  vec3 c = mix(vec3(0.36, 0.66, 0.62), vec3(0.06, 0.36, 0.42), smoothstep(0.0, 26.0, d)); c *= 0.82 + o * 0.4;
  float crista = smoothstep(0.42, 0.5, sin(d * 0.72 - uTempo * 0.9 + r(vec2(vP.x * 0.12, d * 0.1)) * 3.0) * 0.5) * smoothstep(20.0, 4.0, d) * r(vec2(vP.x * 1.3, d * 2.0));
  float espuma = smoothstep(0.9, 0.0, d) + crista * 1.1;
  vec3 v = normalize(cameraPosition - vP); float brilho = pow(max(0.0, r(vec2(vP.x * 2.6 + uTempo, vP.z * 7.0 - uTempo * 1.4)) - 0.62) * 2.6, 3.0) * 0.6;
  c = mix(c, vec3(0.94, 0.97, 0.96), clamp(espuma, 0.0, 1.0)) + brilho * (1.0 - v.y);
  gl_FragColor = vec4(c, smoothstep(0.0, 0.5, d) * smoothstep(95.0, 40.0, d));
}`,
  }));
  m.position.set(0, -0.62, AREIA_ATE - 74); m.renderOrder = 0;
  return m;
}

function lugares(): Lugar[] {
  const acaso = sorteio(31), r: Lugar[] = [];
  for (let i = 0; i < 2; i++) for (let x = -10.6; x <= 10.6; x += 0.95 + acaso() * 1.2) if (acaso() < 0.78) r.push({ x, y: 0.4 + i * 0.4, z: -10 - i * 0.85 });
  for (const l of [-1, 1]) for (let z = -6; z <= 6; z += 1.1 + acaso() * 1.7) if (acaso() < 0.7) r.push({ x: l * (14.4 + acaso() * 0.8), y: 0, z });
  for (let i = 0; i < 16; i++) r.push({ x: -34 + acaso() * 68, y: -0.65, z: -17 - acaso() * 15 });
  return r;
}

export function criarOrla({ nitidez, leve, modesta }: Opcoes): Cenario {
  const grupo = new THREE.Group(), acabamento = leve ? 'liso' : 'foto', paleta = criarPaletas(nitidez, { leve, modesta, molhado: 0 })[acabamento], tempo = { value: 0 };
  const o = new Obra(); calcadao(o); grupo.add(erguer(o, paleta, modesta));
  grupo.add(criarPiso(criar('piso', acabamento, nitidez, modesta, pintura({ dentro: '#2f7fae', garrafao: '#e8b13a', fora: '#c9604a', linha: '#fbf6e8' }, leve ? 0.35 : modesta ? 0.75 : 1), 0)));
  grupo.add(coqueiros([[-19.2, 0.4, -12.4], [19.2, 0.4, -12.4], [-19.2, 0.4, 0], [19.2, 0.4, 0], [-19.2, 0.4, 9], [19.2, 0.4, 9], [-13.5, -0.65, -17], [-5.2, -0.65, -18.5], [4.4, -0.65, -17.4], [13, -0.65, -19], [-27, -0.65, -18], [28, -0.65, -17.5], [-30, 0, 4], [31, 0, 5]], leve, tempo));
  grupo.add(mar(tempo));
  for (const giro of [Math.PI, 0]) grupo.add(horizonte('horizonte-orla', { giro, largo: 3.93, alto: 230, y: 46, claro: 1.05, some: [0.86, 0.5] }));
  const gente = new Plateia(lugares(), [1.12, 1.1, 1.05]); grupo.add(gente.malha);
  return {
    grupo, gente, look: { bloom: 0.16, grade: 0.42, vignette: 0.24, grain: 0.08 }, grade: null, passar: (dt) => { tempo.value += dt; },
    ceu: { preset: 'day', intensity: 5.4, elevation: 58, azimuth: 38, ambient: 1.35, colors: { zenith: '#2f77bd', horizon: '#b9d6e6', ground: '#c9b590', sun: '#fff3dc' } },
  };
}
