import { describe, expect, it } from 'vitest';
import { desenhaPorCpu, placaModesta } from '../placa';

describe('placa', () => {
  it.each(['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 'llvmpipe (LLVM 15)', 'Microsoft Basic Render Driver'])('%s abre no modo leve', (n) => {
    expect(desenhaPorCpu(n)).toBe(true);
  });
  it.each(['ANGLE (Apple, ANGLE Metal Renderer: AMD Radeon Pro 5300M)', 'ANGLE (Intel, Intel(R) UHD Graphics 630)', ''])('%s abre completo', (n) => {
    expect(desenhaPorCpu(n)).toBe(false);
  });
});

describe('placaModesta', () => {
  it.each([
    'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) UHD Graphics 630, Unspecified Version)',
    'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0)',
  ])('reconhece a integrada %s', (nome) => expect(placaModesta(nome)).toBe(true));

  it.each([
    'ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5300M, Unspecified Version)',
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0)',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
    '',
  ])('deixa como está %s', (nome) => expect(placaModesta(nome)).toBe(false));
});
