/** How much work each picture takes. `res` is canvas pixels per unit of the stage. */
export interface Quality { readonly res: number; readonly fps: number; readonly glow: boolean }

const FULL: Quality = { res: 1.5, fps: 60, glow: true };
const LIGHT: Quality = { res: 0.5, fps: 30, glow: false };

/** True for the drivers that draw with the processor, on computers where the browser has no graphics card to use. */
export const drawnByCpu = (renderer: string): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);

export const qualityOf = (byCpu: boolean): Quality => (byCpu ? LIGHT : FULL);

/** Name of what draws in this browser, or nothing when it does not tell. */
function rendererName(): string {
  if (typeof document === 'undefined') return '';
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

export const QUALITY = qualityOf(drawnByCpu(rendererName()));
