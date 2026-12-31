/** Traduz botões em lances. Os mesmos quatro botões mudam de sentido entre ataque e defesa. */
import type { Acao } from './jogo/tipos.ts';
import type { Entrada } from './jogo/partida.ts';

export const BOTOES = ['a', 'b', 'x', 'y', 'drible', 'tesoura', 'simula'] as const;
export type Botao = (typeof BOTOES)[number];
/** O que está apertado agora e o analógico, com y para cima. */
export interface Aperto { x: number; y: number; corre: boolean; botoes: Readonly<Record<Botao, boolean>> }
/** Segundos para encher a barra de força. */
export const CARGA = 0.95;
const FORTES: Readonly<Partial<Record<Botao, Acao>>> = { a: 'passe', b: 'chute', x: 'lancamento', y: 'enfiada' };

export class Comandos {
  /** Botão que está carregando força e há quanto tempo. */
  carga: { botao: Botao; t: number } | null = null;
  private antes: Readonly<Record<Botao, boolean>> = Object.fromEntries(BOTOES.map((b) => [b, false])) as Record<Botao, boolean>;
  private fila: { acao: Acao; forca: number } | null = null; private troca = false; private goleiro = false; private soltar = false; private toque = false;

  /** Força atual, de 0 a 1, para a barra na tela. */
  get forca(): number { return this.carga ? Math.min(1, this.carga.t / CARGA) : 0; }
  zerar(): void { this.carga = null; this.fila = null; this.troca = false; this.soltar = false; this.toque = false; }

  /** Lê os botões uma vez por quadro. */
  ler(a: Aperto, atacando: boolean, dt: number): void {
    const desce = (b: Botao): boolean => a.botoes[b] && !this.antes[b];
    if (desce('b')) this.toque = true;
    // Quem apertou na defesa precisa soltar antes de passar a carregar no ataque.
    if (this.soltar && !(['a', 'b', 'x', 'y'] as const).some((b) => a.botoes[b])) this.soltar = false;
    if (this.carga) {
      const { botao, t } = this.carga;
      if (!atacando) this.carga = null;
      else if (!a.botoes[botao] || t >= CARGA * 1.15) { this.fila = { acao: FORTES[botao]!, forca: Math.min(1, t / CARGA) }; this.carga = null; this.soltar = a.botoes[botao]; }
      else this.carga = { botao, t: t + dt };
    }
    if (atacando) { if (!this.carga && !this.soltar) for (const b of ['a', 'b', 'x', 'y'] as const) if (desce(b)) { this.carga = { botao: b, t: 0 }; break; } if (desce('drible')) this.fila = { acao: 'drible', forca: 0 }; }
    else { if (desce('a')) this.troca = true; if (desce('b')) this.fila = { acao: 'bote', forca: 0 }; if (desce('x')) this.fila = { acao: 'carrinho', forca: 0 }; if (desce('a') || desce('b') || desce('x') || desce('y')) this.soltar = true; if (desce('tesoura')) this.fila = { acao: 'tesoura', forca: 0 }; }
    if (desce('simula')) this.fila = { acao: 'simula', forca: 0 };
    this.goleiro = !atacando && a.botoes.y; this.antes = { ...a.botoes };
  }

  /** Entrega o que foi pedido desde a última vez. `olhar` é o rumo da câmera no chão. */
  entregar(a: Pick<Aperto, 'x' | 'y' | 'corre'>, olhar: number): Entrada {
    const s = Math.sin(olhar), c = Math.cos(olhar), m = Math.hypot(a.x, a.y), k = m < 0.14 ? 0 : m > 1 ? 1 / m : 1;
    const e: Entrada = { mx: (a.y * s - a.x * c) * k, mz: (a.y * c + a.x * s) * k, corre: a.corre, troca: this.troca, goleiro: this.goleiro, pedido: this.fila, toque: this.toque }; this.fila = null; this.troca = false; this.toque = false; return e;
  }
}
