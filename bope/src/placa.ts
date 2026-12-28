/** Verdadeiro nos programas que desenham com o processador, em computadores sem placa de vídeo para o navegador. */
export const desenhaPorCpu = (placa: string): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(placa);

/** Nome de quem desenha neste navegador, ou nada quando ele não conta. */
function nomeDaPlaca(): string {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const dados = gl.getExtension('WEBGL_debug_renderer_info');
  const nome = String(gl.getParameter(dados ? dados.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return nome;
}

/** Sem placa, o jogo abre leve: sem sombra, sem névoa e com menos pontos na tela. */
export const criarModoLeve = (): boolean => desenhaPorCpu(nomeDaPlaca());
