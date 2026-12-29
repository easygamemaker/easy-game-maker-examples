/** Placar, avisos e botões de toque. Só escreve no documento quando algo mudou. */
import type { Dupla } from './jogo/equipes.ts';

const pegar = <T extends HTMLElement = HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e) throw new Error(`falta #${id}`); return e as T; };
export interface Quadro { a: number; b: number; relogio: number; posse: number; folego: number; defendendo: boolean; /** Falso no treino livre. */ conta: boolean; /** Só há posse na partida completa. */ comPosse: boolean }

export class Tela {
  private readonly aviso = pegar('aviso'); private readonly medidor = pegar('medidor');
  private escrito = ''; private some = 0;
  private readonly rotulos = [...document.querySelectorAll<HTMLButtonElement>('#toques button')];

  /** Nome e cor de cada time; sem adversário, o lado direito some. */
  times(a: Dupla, b: Dupla | null): void {
    for (const [lado, d] of [['a', a], ['b', b]] as const) for (const e of document.querySelectorAll<HTMLElement>(`#placar .${lado}`)) { e.hidden = !d; if (d) { e.textContent = d.nome; e.style.background = d.cor; e.style.color = d.tinta; } }
    pegar('pb').hidden = !b; this.escrito = '';
  }
  dizer(texto: string, segundos = 1.3): void { this.aviso.textContent = texto; this.aviso.classList.add('vale'); this.some = segundos; }

  toques(apertar: (c: string) => void, soltar: (c: string) => void): void {
    pegar('toques').hidden = false; pegar('folego').style.display = 'none';
    for (const b of this.rotulos) {
      const c = b.dataset.tecla!;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); apertar(c); });
      for (const n of ['pointerup', 'pointercancel'] as const) b.addEventListener(n, () => { b.classList.remove('on'); soltar(c); });
    }
  }
  aoMudarCamera(fn: () => void): void { pegar('camera').addEventListener('click', (e) => { fn(); (e.currentTarget as HTMLElement).blur(); }); }

  /** Barra do arremesso ao lado do atleta; `cheio` de 0 a 1, com o ponto certo em 0,86. */
  medir(x: number, y: number, cheio: number | null, qualidade: number | null): void {
    this.medidor.hidden = cheio === null;
    if (cheio === null) return;
    this.medidor.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    (this.medidor.firstElementChild as HTMLElement).style.transform = `scaleY(${Math.min(1, cheio).toFixed(3)})`;
    this.medidor.className = qualidade === null ? '' : qualidade > 0.85 ? 'bom' : 'ruim';
  }

  passar(dt: number, q: Quadro): void {
    if (this.some > 0) { this.some -= dt; if (this.some <= 0) this.aviso.classList.remove('vale'); }
    const s = Math.ceil(q.relogio), agora = [q.a, q.b, s, Math.ceil(q.posse), Math.round(q.folego * 40), q.defendendo, q.conta, q.comPosse].join();
    if (agora === this.escrito) return;
    this.escrito = agora;
    pegar('pa').textContent = String(q.a); pegar('pb').textContent = String(q.b);
    pegar('relogio').textContent = !q.conta ? 'Livre' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const p = pegar('posse'); p.hidden = !q.comPosse; p.textContent = String(Math.ceil(q.posse)); p.classList.toggle('pouco', q.posse < 5);
    (pegar('folego').firstElementChild as HTMLElement).style.transform = `scaleX(${q.folego.toFixed(3)})`;
    const nomes = q.defendendo ? ['Toco', 'Trocar', 'Roubar', 'Correr'] : ['Arremessar', 'Passar', 'Drible', 'Correr'];
    this.rotulos.forEach((r, i) => { r.textContent = nomes[i]!; });
  }
}
