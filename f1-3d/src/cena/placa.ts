import * as THREE from 'three';

/** Verdadeiro nos programas que desenham com o processador, em computadores sem placa de vídeo para o navegador. */
export const desenhaPorCpu = (placa: string): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(placa);

/** Verdadeiro nas placas integradas, comuns em notebooks. Dentro do Play, o Chrome usa a integrada mesmo havendo outra melhor. */
export const placaModesta = (placa: string): boolean =>
  (/intel/i.test(placa) && !/\barc\b/i.test(placa)) || /radeon(\(tm\))? (vega \d+ )?graphics/i.test(placa);

/** Quem desenha neste navegador. Pergunta ao desenhista do próprio jogo: abrir outro só para isso custa segundos sem placa. */
export function nomeDaPlaca(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext();
  const dados = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(dados ? dados.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}

/** Troca os materiais realistas por foscos simples: sem placa, preparar cada um dos realistas leva segundos. */
export function aliviar(...cenas: readonly THREE.Object3D[]): void {
  const simples = new Map<THREE.Material, THREE.Material>();
  const trocar = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial)) return m;
    const feito = simples.get(m);
    if (feito) return feito;
    const pronto = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest });
    // Sem o brilho rasante do material completo, o asfalto ficaria preto.
    if (m.roughnessMap) pronto.color.multiplyScalar(2);
    simples.set(m, pronto);
    return pronto;
  };
  for (const cena of cenas)
    cena.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(trocar) : trocar(o.material as THREE.Material);
    });
}
