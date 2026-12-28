import { FASES } from './niveis';
import type { Fuzil, Jogador } from './logica';

/** O que aparece por cima do jogo. Só escreve no documento quando algo mudou. */
const pegar = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`falta #${id}`);
  return e;
};

export interface Tela {
  pronta(aoEntrar: () => void): void;
  /** Deixa só a foto na abertura: sem placa, tocar o vídeo pesa. */
  semVideo(): void;
  jogando(): void;
  fim(titulo: string, resumo: string): void;
  erro(texto: string, botao?: string): void;
  objetivo(texto: string): void;
  fase(n: number): void;
  acerto(fatal: boolean): void;
  passar(dt: number, fuzil: Fuzil, jogador: Jogador, mira: number, abertura: number, aviso: string): void;
}

export function criarTela(): Tela {
  const [abertura, jogo, entrar, cruz, marca, dano, municao, aviso] = ['abertura', 'jogo', 'entrar', 'cruz', 'acerto', 'dano', 'municao', 'aviso'].map(pegar) as [HTMLElement, HTMLElement, HTMLButtonElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const [pente, reserva] = [municao.querySelector('b'), municao.querySelector('span')];
  let brilho = 0;
  let escrito = '';
  return {
    pronta(aoEntrar): void {
      entrar.textContent = 'Começar';
      entrar.disabled = false;
      entrar.addEventListener('click', aoEntrar);
    },
    semVideo(): void {
      const video = abertura.querySelector('video');
      video?.removeAttribute('src');
      video?.load();
    },
    jogando(): void {
      abertura.hidden = true;
      jogo.hidden = false;
      abertura.querySelector('video')?.pause();
    },
    fim(titulo, resumo): void {
      abertura.hidden = false;
      jogo.hidden = true;
      void abertura.querySelector('video')?.play().catch(() => undefined);
      const h1 = abertura.querySelector('h1');
      if (h1) h1.textContent = titulo;
      pegar('resumo').textContent = resumo;
      entrar.textContent = 'Jogar de novo';
    },
    erro(texto, botao = 'Não foi possível carregar'): void {
      pegar('resumo').textContent = texto;
      entrar.textContent = botao;
    },
    objetivo(texto): void {
      pegar('objetivo').textContent = texto;
    },
    fase(n): void {
      pegar('fase').textContent = n === FASES.length - 1 ? '' : `Fase ${n}: ${FASES[n]?.nome ?? ''}`;
    },
    acerto(fatal): void {
      brilho = 1;
      marca.classList.toggle('fatal', fatal);
    },
    passar(dt, fuzil, jogador, mira, abre, texto): void {
      brilho = Math.max(0, brilho - dt * 5);
      marca.style.opacity = String(brilho);
      cruz.style.opacity = String(Math.max(0, 1 - mira * 2.5));
      cruz.style.setProperty('--abre', `${(9 + abre * 22).toFixed(1)}px`);
      dano.style.opacity = String(Math.max(0, 1 - jogador.vida / 100) ** 0.8);
      const agora = `${fuzil.pente}/${fuzil.reserva}/${texto}`;
      if (agora === escrito) return;
      escrito = agora;
      if (pente) pente.textContent = String(fuzil.pente);
      if (reserva) reserva.textContent = String(fuzil.reserva);
      municao.classList.toggle('pouca', fuzil.pente <= 8);
      aviso.textContent = texto;
    },
  };
}
