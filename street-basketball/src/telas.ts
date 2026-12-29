/** Folhas fora da partida: início, escolha, confronto, pausa, resultado e taça. */
import { DUPLAS, LOCAIS, dupla, ficha, local, type Dupla, type DuplaId, type QuadraId } from './jogo/equipes.ts';
import type { Campeonato, Confronto, Placar } from './jogo/campeonato.ts';

const pegar = <T extends HTMLElement = HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e) throw new Error(`falta #${id}`); return e as T; };
const criar = <K extends keyof HTMLElementTagNameMap>(tag: K, texto = '', classe = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.textContent = texto; if (classe) e.className = classe; return e; };

export type Folha = 'inicio' | 'escolha' | 'confronto' | 'jogo' | 'pausa' | 'fim' | 'taca';
const FOLHAS: readonly Folha[] = ['inicio', 'escolha', 'confronto', 'jogo', 'pausa', 'fim', 'taca'];
/** Botão que recebe o foco quando a folha abre. */
const FOCO: Partial<Record<Folha, string>> = { inicio: 'ir-campeonato', escolha: 'escolhi', confronto: 'jogar', pausa: 'continuar', fim: 'seguir', taca: 'taca-sair' };
const FILMES: Partial<Record<Folha, string>> = { inicio: 'abertura', taca: 'taca' };
const NIVEIS = [{ id: '0.2', nome: 'Leve' }, { id: '0.5', nome: 'Médio' }, { id: '0.85', nome: 'Difícil' }] as const;
const NOTAS = [['Velocidade', 'vel'], ['Arremesso', 'arremesso'], ['Enterrada', 'enterrada'], ['Defesa', 'defesa']] as const;
const cartaz = (d: DuplaId): string => `./arte/dupla-${d}.webp`;

export interface Escolha { dupla: DuplaId; quadra: QuadraId; nivel: number; rivais: boolean; relogio: boolean }
export interface Linha { nome: string; dupla: Dupla; pontos: number; enterradas: number; tocos: number; roubos: number }

export class Telas {
  escolha: Escolha;
  atual: Folha = 'inicio';
  constructor(inicio: Escolha, private readonly comVideo: boolean) {
    this.escolha = inicio;
    this.radios(pegar('duplas'), DUPLAS.map((d) => this.cartao(d)), () => this.escolha.dupla, (id) => { this.escolha = { ...this.escolha, dupla: id as DuplaId }; });
    this.radios(pegar('quadras'), LOCAIS.map((l) => this.opcao(l.id, l.nome)), () => this.escolha.quadra, (id) => { this.escolha = { ...this.escolha, quadra: id as QuadraId }; });
    this.radios(pegar('niveis'), NIVEIS.map((n) => this.opcao(n.id, n.nome)), () => String(this.escolha.nivel), (id) => { this.escolha = { ...this.escolha, nivel: Number(id) }; });
    this.chave('com-rivais', this.escolha.rivais, (v) => { this.escolha = { ...this.escolha, rivais: v }; });
    this.chave('com-relogio', this.escolha.relogio, (v) => { this.escolha = { ...this.escolha, relogio: v }; });
  }

  ao(id: string, fn: () => void): void { pegar(id).addEventListener('click', fn); }
  aoVoltar(fn: () => void): void { for (const b of document.querySelectorAll('[data-voltar]')) b.addEventListener('click', fn); }

  /** A pausa e o resultado ficam por cima do jogo; as outras folhas cobrem tudo. */
  abrir(f: Folha): void {
    this.atual = f;
    for (const g of FOLHAS) pegar(g).hidden = g !== f && !(g === 'jogo' && f === 'pausa');
    for (const [g, nome] of Object.entries(FILMES)) {
      const v = pegar<HTMLVideoElement>(`filme-${nome}`);
      if (g !== f) { v.pause(); continue; }
      if (!this.comVideo) continue;
      if (!v.src) v.src = `./video/${nome}.mp4`;
      // O navegador pode recusar: a imagem parada continua no lugar.
      v.play().catch(() => undefined);
    }
    const alvo = FOCO[f];
    // Dentro de outra página, puxar o foco antes do primeiro toque é proibido.
    if (alvo && navigator.userActivation?.hasBeenActive !== false) pegar(alvo).focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
  }

  chave(id: string, ligada: boolean, mudar: (v: boolean) => void): void {
    const b = pegar(id); b.setAttribute('aria-checked', String(ligada));
    b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); mudar(v); });
  }
  private opcao(id: string, nome: string): HTMLButtonElement { const b = criar('button', nome); b.dataset.id = id; return b; }
  private cartao(d: Dupla): HTMLButtonElement {
    const b = criar('button', '', 'dupla'), img = criar('img'), texto = criar('span', '', 'dados');
    b.dataset.id = d.id; b.style.setProperty('--cor', d.cor); b.style.setProperty('--tinta-dupla', d.tinta);
    img.src = cartaz(d.id); img.alt = ''; img.width = 800; img.height = 1000;
    texto.append(criar('strong', d.nome), criar('em', d.atletas.map((a) => ficha(a).nome).join(' e ')));
    const notas = criar('span', '', 'notas');
    for (const [nome, k] of NOTAS) {
      const n = d.atletas.reduce((s, a) => s + ficha(a)[k], 0) / d.atletas.length, linha = criar('span'), barra = criar('i');
      barra.style.setProperty('--n', n.toFixed(2)); linha.append(criar('small', nome), barra); notas.append(linha);
    }
    texto.append(notas); b.append(img, texto);
    return b;
  }
  /** Grupo de escolha única; as setas andam entre as opções, como num grupo de rádio comum. */
  private radios(caixa: HTMLElement, botoes: readonly HTMLButtonElement[], atual: () => string, mudar: (id: string) => void): void {
    const pintar = (): void => botoes.forEach((b) => { const sim = b.dataset.id === atual(); b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
    const ir = (b: HTMLButtonElement): void => { mudar(b.dataset.id!); pintar(); };
    if (caixa.tagName === 'FIELDSET') caixa.setAttribute('role', 'radiogroup');
    botoes.forEach((b, i) => {
      b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', () => ir(b));
      b.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const n = botoes[(i + d + botoes.length) % botoes.length]!; ir(n); n.focus(); });
    });
    caixa.append(...botoes); pintar();
  }

  inicio(c: Campeonato | null, j: Confronto | null): void {
    const meio = c !== null && j !== null && (c.placares.length > 0 || c.derrotas > 0);
    pegar('ir-campeonato').querySelector('small')!.textContent = meio ? `Continuar com ${dupla(c.dupla).nome}: jogo ${j.numero} de ${LOCAIS.length}, ${local(j.quadra).nome}` : 'Três quadras, três duplas, uma taça';
    pegar('zerar').hidden = !meio;
    this.abrir('inicio');
  }
  escolher(treino: boolean): void {
    for (const e of document.querySelectorAll<HTMLElement>('.so-treino')) e.hidden = !treino;
    this.abrir('escolha');
  }
  confronto(e: { minha: DuplaId; deles: DuplaId; quadra: QuadraId; rivais: boolean }, c: Campeonato | null): void {
    const l = local(e.quadra), pos = LOCAIS.indexOf(l), caixa = pegar('confronto');
    for (const [classe, id] of [['a', e.minha], ['b', e.deles]] as const) {
      const d = dupla(id), lado = caixa.querySelector<HTMLElement>(`.${classe}`)!;
      lado.style.setProperty('--cor', d.cor); lado.style.setProperty('--tinta-dupla', d.tinta);
      lado.querySelector('img')!.src = cartaz(id); lado.querySelector('p')!.textContent = d.nome;
    }
    caixa.classList.toggle('solo', !e.rivais);
    pegar('rodada').textContent = c ? `Jogo ${pos + 1} de ${LOCAIS.length}` : 'Treino';
    pegar('confronto-titulo').textContent = l.nome; pegar('hora').textContent = l.hora;
    const ol = pegar('caminho'); ol.hidden = !c;
    ol.replaceChildren(...LOCAIS.map((q, i) => { const p = c?.placares[i], li = criar('li', p ? `${q.nome} ${p[0]} a ${p[1]}` : q.nome); if (p) li.className = 'feito'; if (i === pos) li.setAttribute('aria-current', 'step'); return li; }));
    this.pronto(false); this.abrir('confronto');
  }
  pronto(sim: boolean): void {
    const b = pegar<HTMLButtonElement>('jogar'); b.disabled = !sim; b.textContent = sim ? 'Jogar' : 'Montando…';
    if (sim && this.atual === 'confronto') b.focus({ preventScroll: true });
  }
  falha(texto: string): void { const p = pegar('falha'); p.textContent = texto; p.hidden = false; this.abrir('inicio'); }

  resultado(titulo: string, placar: Placar, linhas: readonly Linha[], seguir: string): void {
    pegar('fim-titulo').textContent = titulo; pegar('fim-placar').textContent = `${placar[0]} a ${placar[1]}`;
    pegar('fim-tabela').replaceChildren(...linhas.map((l) => {
      const tr = criar('tr'), th = criar('th', l.nome); th.scope = 'row'; th.style.setProperty('--cor', l.dupla.cor);
      tr.append(th, ...[l.pontos, l.enterradas, l.tocos, l.roubos].map((n) => criar('td', String(n))));
      return tr;
    }));
    pegar('seguir').textContent = seguir; this.abrir('fim');
  }
  taca(c: Campeonato): void {
    const d = dupla(c.dupla);
    pegar('taca-dupla').textContent = `${d.nome}: ${d.atletas.map((a) => ficha(a).nome).join(' e ')}`;
    pegar('taca-placares').replaceChildren(...c.placares.map((p, i) => criar('li', `${LOCAIS[i]!.nome} ${p[0]} a ${p[1]}`)));
    this.abrir('taca');
  }
}
