/** Arquibancada em degraus, com o público recortado em fileiras: cada pessoa pula no seu tempo e tem a própria cor de roupa. */
import * as THREE from 'three';
import { CLIMA } from './clima3d.ts';
import { barra, caixa, juntar } from './malha.ts';

export const FILEIRAS = 16;
const FUNDO = 0.85, SOBE = 0.6, CHAO = 1.6, LONGO = 56, SETOR = 12.7, LADRILHO = 6.1, ALTO = LADRILHO / 4, PESSOAS = 14;
/** Material das pessoas: a textura traz quatro fileiras de catorze. */
export function publico(mapa: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: mapa, alphaTest: 0.42, roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (x) => {
    x.uniforms.uHora = CLIMA.uHora;
    x.fragmentShader = x.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHora; float acaso1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }')
      .replace('#include <map_fragment>', `
      float coluna = floor(vMapUv.x * ${PESSOAS}.0), faixa = floor(vMapUv.y * 4.0), dele = acaso1(coluna * 1.7 + floor(vMapUv.y) * 31.0);
      float pula = step(0.55, dele) * abs(sin(uHora * (2.6 + dele * 2.0) + dele * 40.0)) * 0.014;
      vec2 uvp = vec2(vMapUv.x, max(faixa / 4.0 + 0.002, vMapUv.y - pula)); vec4 gente = texture2D(map, uvp, -0.6);
      vec3 roupa = mix(vec3(1.0), 0.3 + 0.7 * vec3(acaso1(coluna + 3.1), acaso1(coluna + 7.7), acaso1(coluna + 5.3)), 0.55 * step(fract(vMapUv.y * 4.0), 0.56));
      diffuseColor *= vec4(gente.rgb * roupa * 0.82, gente.a);`);
  };
  m.customProgramCacheKey = () => 'publico'; return m;
}
/** Uma arquibancada: `x` é a beira de baixo, `l` o lado para onde ela sobe, `z` o meio. Devolve as pessoas e a obra. */
export function arquibancada(x: number, l: 1 | -1, z: number, cor: string, acaso: () => number): { gente: THREE.BufferGeometry; obra: THREE.BufferGeometry } {
  const gente: THREE.BufferGeometry[] = [], o: THREE.BufferGeometry[] = [], topo = CHAO + FILEIRAS * SOBE, fim = FILEIRAS * FUNDO;
  for (let r = 0; r < FILEIRAS; r++) {
    const px = x + l * (r + 0.5) * FUNDO, y = CHAO + r * SOBE; o.push(caixa(FUNDO, y + 0.02, LONGO, px, y / 2, z, r % 2 ? '#8e9397' : '#9a9fa3'));
    for (let k = 0; k < 4; k++) {
      const g = new THREE.PlaneGeometry(SETOR, ALTO), u = g.getAttribute('uv'), sobra = Math.floor(acaso() * PESSOAS) / PESSOAS + r * 3 + k * 5, faixa = Math.floor(acaso() * 4);
      for (let i = 0; i < u.count; i++) u.setXY(i, sobra + u.getX(i) * SETOR / LADRILHO, r + (faixa + 0.004 + u.getY(i) * 0.992) / 4);
      gente.push(g.rotateY(-l * Math.PI / 2).translate(px, y + ALTO / 2 - 0.3, z + (k - 1.5) * (SETOR + 1.3)));
    }
  }
  // Corredores claros, guarda-corpo, parede do fundo, laterais e a cobertura com treliças.
  for (const k of [-1, 0, 1]) for (let r = 0; r < FILEIRAS; r++) o.push(caixa(FUNDO, 0.05, 1.1, x + l * (r + 0.5) * FUNDO, CHAO + r * SOBE + 0.04, z + k * (SETOR + 1.3), '#d8c25a'));
  o.push(caixa(0.3, CHAO, LONGO, x - l * 0.2, CHAO / 2, z, cor), barra([x - l * 0.1, CHAO + 0.95, z - LONGO / 2], [x - l * 0.1, CHAO + 0.95, z + LONGO / 2], 0.035, '#e6e8ea'), caixa(0.25, 3.4, LONGO, x + l * (fim + 0.1), topo + 1.4, z, '#3a4048'), caixa(0.3, 0.7, LONGO, x + l * (fim - 0.1), topo + 2.7, z, cor));
  for (let k = 0; k <= 8; k++) { const a = z + (k / 8 - 0.5) * (LONGO - 0.6), f = x + l * (fim + 0.4), c = x + l * 1.2; o.push(barra([x - l * 0.1, CHAO, a], [x - l * 0.1, CHAO + 0.95, a], 0.03, '#e6e8ea')); if (k % 2 === 0) o.push(barra([f, 0, a], [f, topo + 4.6, a], 0.2, '#5a6068'), barra([f, topo + 4.4, a], [c, topo + 5.7, a], 0.13, '#cfd3d7'), barra([f, topo + 2.2, a], [x + l * fim * 0.45, topo + 5.1, a], 0.09, '#cfd3d7')); }
  const teto = caixa(fim + 1.4, 0.18, LONGO + 2, 0, 0, 0, '#e2e5e7'); teto.rotateZ(-l * 0.095).translate(x + l * (fim / 2 + 0.6), topo + 5.15, z); o.push(teto, caixa(0.25, 0.8, LONGO + 2, x - l * 0.1, topo + 5.75, z, cor));
  return { gente: juntar(gente), obra: juntar(o) };
}
