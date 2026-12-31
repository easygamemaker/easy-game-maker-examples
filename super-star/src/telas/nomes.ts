/** Editor: troca o nome dos times e dos jogadores neste aparelho. */
import { abrirEdicao, elencoEditado, LIMITE, restaurar, salvarEdicao, trocarJogador, trocarTime, type Edicao } from '../dados/edicao.ts';
import { clube, usarNomes } from '../jogo/clubes.ts';
import { encherTimes, uniforme } from './camisa.ts';

const de = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export class TelaNomes {
  private e: Edicao = abrirEdicao(); private id = '';
  constructor(private readonly sair: () => void) {
    usarNomes(this.e); de('nomes-voltar').onclick = () => this.fechar(); de('nomes-restaurar').onclick = () => this.guardar(restaurar(this.e, this.id)); const s = de<HTMLSelectElement>('nomes-time'); s.onchange = () => this.mostrar(s.value);
    // As letras digitadas aqui não podem virar comando de jogo.
    for (const n of ['keydown', 'keyup'] as const) de('nomes').addEventListener(n, (ev) => { if (ev.target instanceof HTMLInputElement && ev.key !== 'Escape') ev.stopPropagation(); });
    de('nomes').addEventListener('change', (ev) => { const i = ev.target; if (!(i instanceof HTMLInputElement)) return; const { campo, num } = i.dataset; this.guardar(num ? trocarJogador(this.e, this.id, Number(num), i.value) : trocarTime(this.e, this.id, campo as 'nome' | 'sigla', i.value)); });
  }
  mostrar(id: string): void { this.id = id; encherTimes(de('nomes-time'), ['brasil', 'europa', 'nacoes']); this.pintar(); de('nomes-lista').scrollTop = 0; }
  /** Sair do campo grava o que ainda estava sendo digitado. */
  fechar(): void { if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur(); this.sair(); }
  private guardar(e: Edicao): void { this.e = e; usarNomes(e); de('nomes-aviso').hidden = salvarEdicao(e); encherTimes(de('nomes-time'), ['brasil', 'europa', 'nacoes']); this.pintar(); }
  private pintar(): void {
    const c = clube(this.id), lista = de('nomes-lista'), p = elencoEditado(c, this.e); de<HTMLSelectElement>('nomes-time').value = c.id; de('nomes-camisa').innerHTML = uniforme(c); de<HTMLInputElement>('nomes-nome').value = c.nome; de<HTMLInputElement>('nomes-sigla').value = c.sigla; de('nomes-restaurar').hidden = !this.e.times[c.id] && !this.e.jogadores[c.id];
    if (lista.childElementCount !== p.length) lista.replaceChildren(...p.map(() => { const l = document.createElement('label'), i = document.createElement('input'); i.maxLength = LIMITE.jogador; i.autocomplete = 'off'; i.spellcheck = false; l.append(document.createElement('b'), document.createElement('small'), i, document.createElement('span')); return l; }));
    // Só atualiza o que mudou: o campo seguinte já pode estar em uso.
    for (const [k, j] of p.entries()) { const [num, pos, campo, curto] = lista.children[k]!.children as unknown as [HTMLElement, HTMLElement, HTMLInputElement, HTMLElement]; num.textContent = String(j.num); pos.textContent = j.pos; campo.dataset.num = String(j.num); campo.setAttribute('aria-label', `Nome do camisa ${j.num}`); if (campo !== document.activeElement) campo.value = j.nome; curto.textContent = j.curto; }
  }
}
