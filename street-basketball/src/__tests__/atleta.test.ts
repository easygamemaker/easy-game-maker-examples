import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { luzNaPele, relevoMiudo } from '../cena/atleta.ts';
// @ts-expect-error ferramenta em JavaScript, sem tipos
import { contato, parecePele, pareceReflexo } from '../../tools/pele.mjs';

describe('aparência dos atletas', () => {
  it('separa pele, uniforme, creme e reflexo', () => {
    for (const cor of [[150, 92, 62], [70, 45, 36], [205, 150, 118]]) expect(parecePele(...cor, 0.38), String(cor)).toBeGreaterThan(0.9);
    expect(parecePele(214, 150, 40, 0.75), 'mostarda').toBe(0);
    expect(parecePele(130, 12, 45, 0.4), 'vinho').toBeLessThan(0.1);
    expect(parecePele(225, 218, 196, 0.4), 'creme').toBeLessThan(0.1);
    expect(parecePele(214, 198, 182, 0.4), 'creme na sombra').toBeLessThan(0.5);
    expect(parecePele(30, 40, 90, 0.4), 'marinho').toBe(0);
    expect(pareceReflexo(200, 180, 178, 0.36), 'brilho pintado').toBeGreaterThan(0.9);
    expect(pareceReflexo(225, 225, 228, 0.75), 'camisa branca').toBe(0);
  });
  it('a conta de luz do three ainda tem os trechos que a pele troca', () => {
    expect(luzNaPele(THREE.ShaderChunk.lights_physical_pars_fragment)).toContain('gPele');
    expect(() => luzNaPele('outra coisa')).toThrow('three');
  });
  it('o relevo miúdo varia e se repete sem emenda', () => {
    const d = relevoMiudo(), canal = (c: number): number[] => Array.from({ length: 256 * 256 }, (_, i) => d[i * 4 + c]!);
    for (const c of [0, 1, 2]) { const v = canal(c); expect(Math.max(...v.slice(0, 9999)) - Math.min(...v.slice(0, 9999)), `canal ${c}`).toBeGreaterThan(60); }
    let emenda = 0, dentro = 0; for (let y = 0; y < 256; y++) { emenda += Math.abs(d[(y * 256 + 255) * 4]! - d[y * 1024]!); dentro += Math.abs(d[(y * 256 + 100) * 4]! - d[(y * 256 + 101) * 4]!); }
    expect(emenda).toBeLessThan(dentro * 2);
  });
  it('a sombra de contato escurece o canto e deixa livre o alto', () => {
    // Duas paredes em L, com 60 cm.
    const g = new THREE.PlaneGeometry(0.6, 0.6, 12, 12), chao = g.clone().rotateX(-Math.PI / 2), lado = g.clone().rotateY(Math.PI / 2).translate(-0.3, 0.3, 0);
    const junta = (n: string): number[] => [...chao.getAttribute(n).array, ...lado.getAttribute(n).array], q = chao.getAttribute('position').count, ceu = contato(junta('position'), junta('normal'), [...chao.index!.array, ...[...lado.index!.array].map((i) => i + q)]) as Float32Array;
    expect(ceu[6 * 13]).toBeLessThan(0.75); expect(ceu[6 * 13 + 12]).toBeGreaterThan(0.95);
  });
});
