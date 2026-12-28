import { describe, expect, it } from 'vitest';
import { desenhaPorCpu } from '../placa';

describe('placa', () => {
  it.each(['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 'llvmpipe (LLVM 15)', 'Microsoft Basic Render Driver'])('%s abre no modo leve', (n) => {
    expect(desenhaPorCpu(n)).toBe(true);
  });
  it.each(['ANGLE (Apple, ANGLE Metal Renderer: AMD Radeon Pro 5300M)', 'ANGLE (Intel, Intel(R) UHD Graphics 630)', ''])('%s abre completo', (n) => {
    expect(desenhaPorCpu(n)).toBe(false);
  });
});
