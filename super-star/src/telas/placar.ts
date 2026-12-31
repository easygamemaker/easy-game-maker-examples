/** Tudo que fica por cima do campo durante a partida. Só mexe na página quando algo muda. */
import type { Clube } from '../jogo/clubes.ts';
import { CAMPO } from '../jogo/campo.ts';
import { convertidos } from '../jogo/disputa.ts';
import type { Partida } from '../jogo/tipos.ts';

const de = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const TOQUES = { ataque: { KeyJ: 'Passe', KeyK: 'Chute', KeyL: 'Lançar', KeyI: 'Enfiada', KeyU: 'Drible' }, defesa: { KeyJ: 'Trocar', KeyK: 'Bote', KeyL: 'Carrinho', KeyI: 'Goleiro', KeyU: 'Tesoura' } } as const;

/** O ajuste de tela do pacote estica o primeiro canvas que encontra na página: este nasce aqui, depois do canvas do jogo. */
function telaDoRadar(): CanvasRenderingContext2D { const c = document.createElement('canvas'); c.width = 360; c.height = 236; de('radar').append(c); return c.getContext('2d')!; }
export class Placar {
  private readonly escrito = new Map<string, string>(); private resta = 0; private cores: [string, string] = ['#fff', '#000']; private atacando: boolean | null = null; private efeito = false; private pintou = 0;
  private readonly radar = telaDoRadar();
  private por(id: string, texto: string): void { if (this.escrito.get(id) === texto) return; this.escrito.set(id, texto); de(id).textContent = texto; }
  clubes(a: Clube, b: Clube): void { for (const [c, k] of [[a, 'a'], [b, 'b']] as const) { const e = document.querySelector<HTMLElement>(`#placar .${k}`)!; e.textContent = c.sigla; e.style.setProperty('--cor', c.camisa); } this.cores = [a.camisa, b.camisa]; }
  dizer(texto: string, segundos = 1.6, tom: '' | 'calmo' | 'festa' = 'calmo'): void { const e = de('aviso'); e.textContent = texto; e.className = `vale ${tom}`; this.resta = segundos; }
  calar(): void { this.resta = 0; de('aviso').classList.remove('vale'); }
  passar(dt: number, m: Partida, eu: { num: number; nome: string; energia: number }, atacando: boolean, minuto: number, dica: string): void {
    if (this.resta > 0) { this.resta -= dt; if (this.resta <= 0) de('aviso').classList.remove('vale'); }
    for (const [id, t] of [['pa', 0], ['pb', 1]] as const) this.por(id, `${m.placar[t]}${m.disputa ? ` (${convertidos(m.disputa.feitos[t])})` : ''}`); const s = Math.floor(minuto * 60); this.por('relogio', m.disputa ? 'Pênaltis' : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    this.por('numero', String(eu.num)); this.por('nome', eu.nome); this.por('dica', dica); const f = eu.energia.toFixed(2); if (this.escrito.get('folego') !== f) { this.escrito.set('folego', f); (de('folego').firstElementChild as HTMLElement).style.transform = `scaleX(${f})`; }
    if (atacando !== this.atacando) { this.atacando = atacando; const t = TOQUES[atacando ? 'ataque' : 'defesa']; for (const b of document.querySelectorAll<HTMLElement>('#toques [data-tecla]')) { const n = t[b.dataset.tecla as keyof typeof t]; if (n) b.textContent = this.efeito && n === 'Drible' ? 'Efeito' : n; } }
    if ((this.pintou += dt) > 1 / 15) { this.pintou = 0; this.pintarRadar(m, eu.num); }
  }
  /** Falta direta e pênalti: o botão do drible vira efeito, e no celular o radar sai de cima da bola. */
  cobrar(sim: boolean, efeito: boolean): void { const k = `${sim}${efeito}`; if (this.escrito.get('cobrar') === k) return; this.escrito.set('cobrar', k); document.body.classList.toggle('cobrando', sim); this.atacando = null; this.efeito = efeito; }
  /** Barra de força embaixo do atleta, em pontos da tela. Nulo esconde. */
  forca(f: number | null, x = 0, y = 0): void { const e = de('forca'); e.hidden = f === null; if (f !== null) { e.style.transform = `translate(${(x - 43).toFixed(0)}px, ${y.toFixed(0)}px)`; (e.firstElementChild as HTMLElement).style.transform = `scaleX(${f.toFixed(3)})`; } }
  private pintarRadar(m: Partida, num: number): void {
    const c = this.radar, W = 360, H = 236, k = 340 / (2 * CAMPO.meioX), px = (x: number): number => W / 2 + x * k, pz = (z: number): number => H / 2 + z * k, mx = CAMPO.meioX * k, mz = CAMPO.meioZ * k; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(13,31,24,.62)'; c.fillRect(W / 2 - mx, H / 2 - mz, 2 * mx, 2 * mz); c.strokeStyle = 'rgba(243,241,228,.55)'; c.lineWidth = 2; c.strokeRect(W / 2 - mx, H / 2 - mz, 2 * mx, 2 * mz);
    c.beginPath(); c.moveTo(W / 2, H / 2 - mz); c.lineTo(W / 2, H / 2 + mz); c.moveTo(W / 2 + 9.15 * k, H / 2); c.arc(W / 2, H / 2, 9.15 * k, 0, 7); for (const s of [-1, 1]) c.rect(s < 0 ? W / 2 - mx : W / 2 + mx - 16.5 * k, H / 2 - 20.16 * k, 16.5 * k, 40.32 * k); c.stroke();
    for (const p of m.atletas) { if (p.expulso) continue; const eu = p.time === m.humano.time && p.num === num; c.beginPath(); c.arc(px(p.x), pz(p.z), eu ? 8.5 : 6, 0, 7); c.fillStyle = eu ? '#ffd23f' : this.cores[p.time]!; c.fill(); c.lineWidth = 2; c.strokeStyle = eu ? '#0d1f18' : p.time ? '#0d1f18' : '#f3f1e4'; c.stroke(); }
    c.beginPath(); c.arc(px(m.bola.x), pz(m.bola.z), 5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.stroke();
  }
}
