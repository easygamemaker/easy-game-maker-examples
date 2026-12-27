import { describe, expect, it } from 'vitest';
import { drawnByCpu, qualityOf } from '../src/view/quality';

describe('the quality of the picture', () => {
  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
  ])('knows that %s has no graphics card', (name) => {
    expect(drawnByCpu(name)).toBe(true);
  });

  it.each([
    'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) UHD Graphics 630, Unspecified Version)',
    'Apple GPU', 'Adreno (TM) 640', 'Mali-G78', '',
  ])('trusts %s', (name) => {
    expect(drawnByCpu(name)).toBe(false);
  });

  it('asks for less work without a graphics card', () => {
    const [full, light] = [qualityOf(false), qualityOf(true)];
    expect(full).toEqual({ res: 1.5, fps: 60, glow: true });
    expect(light.res).toBeLessThan(full.res);
    expect(light.fps).toBeLessThan(full.fps);
    expect(light.glow).toBe(false);
  });
});
