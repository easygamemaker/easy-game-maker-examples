import type { Game } from 'easy-game-maker/3d';

export interface Vento {
  soprar(): void;
  calar(): void;
}

/** O fundo toca em laço: sem parar antes, cada partida somaria mais um. */
export function criarVento(audio: Game['audio']): Vento {
  let tocando: unknown;
  const calar = (): void => {
    if (tocando instanceof AudioBufferSourceNode) tocando.stop();
    tocando = undefined;
  };
  return {
    calar,
    soprar(): void {
      calar();
      tocando = audio.play('ambiente', { loop: true, gain: 0.14 });
    },
  };
}
