import { FASES } from './niveis';
import type { Arma } from './faca';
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
  fim(titulo: string, resumo: string, botao: string): void;
  /** Escurece e apresenta a próxima fase; sem texto, clareia. */
  passagem(texto: { readonly acima: string; readonly nome: string; readonly resumo: string } | null): void;
  /** Rótulo da fase no canto e a hora na abertura. */
  turno(rotulo: string, hora: string): void;
  /** Vida do chefão, de 0 a 1; nulo esconde a barra. */
  chefe(vida: number | null): void;
  erro(texto: string, botao?: string): void;
  objetivo(texto: string): void;
  fase(n: number): void;
  acerto(fatal: boolean): void;
  /** Qual arma está na mão: a faca não mostra munição nem a cruz aberta. */
  arma(qual: Arma): void;
  passar(dt: number, fuzil: Fuzil, jogador: Jogador, mira: number, abertura: number, aviso: string): void;
}

export function criarTela(): Tela {
  const [abertura, jogo, entrar, cruz, marca, dano, municao, aviso] = ['abertura', 'jogo', 'entrar', 'cruz', 'acerto', 'dano', 'municao', 'aviso'].map(pegar) as [HTMLElement, HTMLElement, HTMLButtonElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const [pente, reserva] = [municao.querySelector('b'), municao.querySelector('span')];
  let brilho = 0;
  let escrito = '';
  let barra: number | null = null;
  const [rotulo, nivel] = [pegar('turno'), pegar('fase')];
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
    passagem(texto): void {
      const e = pegar('passagem');
      e.classList.toggle('cobre', texto !== null);
      if (!texto) return;
      const [acima, nome, resumo] = [e.querySelector('p'), e.querySelector('h2'), e.querySelector('span')];
      if (acima) acima.textContent = texto.acima;
      if (nome) nome.textContent = texto.nome;
      if (resumo) resumo.textContent = texto.resumo;
    },
    turno(texto, hora): void {
      rotulo.textContent = texto;
      const e = abertura.querySelector('.hora');
      if (e) e.textContent = `${hora} · Zona Norte`;
    },
    chefe(vida): void {
      if (vida === barra) return;
      barra = vida;
      const e = pegar('chefe');
      e.hidden = vida === null;
      e.style.setProperty('--vida', String(vida ?? 0));
    },
    fim(titulo, resumo, botao): void {
      abertura.hidden = false;
      jogo.hidden = true;
      void abertura.querySelector('video')?.play().catch(() => undefined);
      const h1 = abertura.querySelector('h1');
      if (h1) h1.textContent = titulo;
      pegar('resumo').textContent = resumo;
      entrar.textContent = botao;
    },
    erro(texto, botao = 'Não foi possível carregar'): void {
      pegar('resumo').textContent = texto;
      entrar.textContent = botao;
    },
    objetivo(texto): void {
      pegar('objetivo').textContent = texto;
    },
    fase(n): void {
      nivel.textContent = n === FASES.length - 1 ? '' : `Realismo ${n}: ${FASES[n]?.nome ?? ''}`;
    },
    acerto(fatal): void {
      brilho = 1;
      marca.classList.toggle('fatal', fatal);
    },
    arma(qual): void {
      jogo.classList.toggle('faca', qual === 'faca');
      const e = municao.querySelector('small');
      if (e) e.textContent = qual === 'faca' ? 'Faca' : 'Fuzil';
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
