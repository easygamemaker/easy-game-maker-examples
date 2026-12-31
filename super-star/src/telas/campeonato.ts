/** A tela de um campeonato: começar, próximo jogo, tabela, rodadas e campeão. */
import { criar, fechar, proximo, tabela, tabelasDosGrupos, terminarSozinho, vivo, type Proximo } from '../campeonato/campeonato.ts';
import { abrir, salvar } from '../campeonato/guardar.ts';
import type { Campeonato, Jogo, Linha, Resultado } from '../campeonato/tipos.ts';
import { chave, type Coluna } from '../campeonato/chave.ts';
import { NOME_LIGA, type Liga } from '../dados/times.ts';
import { clube } from '../jogo/clubes.ts';
import { DIFICULDADES } from '../jogo/partida.ts';
import { encherTimes, marca, uniforme } from './camisa.ts';

const de = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export interface PalcoCampeonato { jogar(c: Campeonato, p: Proximo): void; voltar(): void; ajustes(): { nivel: number; minutos: number } }
const RESUMO: Readonly<Record<Liga, string>> = { nacoes: '48 países em 12 grupos. Passam dois de cada e os oito melhores terceiros. Depois, jogo único até a final.', europa: '36 clubes e oito rodadas. Os oito melhores vão às oitavas; do 9º ao 24º, repescagem em ida e volta.', brasil: '20 clubes, pontos corridos. Os quatro últimos são rebaixados.' };
/** Faixas da tabela: até onde vai a vaga e de onde começa a queda. */
const FAIXAS: Readonly<Record<Liga, (i: number) => string>> = { nacoes: (i) => (i < 2 ? 'sobe' : i === 2 ? 'quase' : ''), europa: (i) => (i < 8 ? 'sobe' : i < 24 ? 'quase' : ''), brasil: (i) => (i === 0 ? 'sobe' : i > 15 ? 'cai' : '') };

type Aba = 'tabela' | 'jogos' | 'chave';
export class TelaCampeonato {
  private c: Campeonato | null = null; private liga: Liga = 'nacoes'; private aba: Aba = 'tabela'; private vista = 0; private apaga = false; private curta = true;
  constructor(private readonly palco: PalcoCampeonato) {
    de('camp-voltar').onclick = () => palco.voltar(); de('camp-ir').onclick = () => this.ir(); de('camp-simular').onclick = () => this.andar(null); de('camp-novo').onclick = () => this.recomecar();
    de<HTMLSelectElement>('camp-time').onchange = () => this.vestir();
    for (const b of document.querySelectorAll<HTMLElement>('#camp-abas button')) b.onclick = () => { this.aba = b.dataset.aba as Aba; this.pintar(); };
    for (const b of document.querySelectorAll<HTMLElement>('#camp-duracao button')) b.onclick = () => { this.curta = b.dataset.curta === '1'; this.pintar(); };
    for (const b of document.querySelectorAll<HTMLElement>('#camp-rodada button')) b.onclick = () => { this.vista = Math.max(0, Math.min(this.c!.rodadas.length - 1, this.vista + Number(b.dataset.vai))); this.pintar(); };
  }
  mostrar(liga: Liga): void { this.liga = liga; this.apaga = false; this.c = abrir(liga); this.vista = this.rodadaAtual(); this.aba = this.c && this.c.rodadas[this.vista]!.fase !== 'liga' ? 'chave' : 'tabela'; if (!this.c) { encherTimes(de('camp-time'), [liga]); this.vestir(); } this.pintar(); }
  /** Grava o resultado da partida que acabou, já com o resto da rodada. */
  registrar(c: Campeonato, r: Resultado): void { this.guardar(fechar(c, r)); }
  private guardar(c: Campeonato): void { const antes = this.c?.atual; this.c = c; de('camp-aviso').hidden = salvar(c); this.vista = this.rodadaAtual(); if (antes !== undefined && c.liga !== 'brasil' && c.rodadas[this.vista]!.fase !== 'liga') this.aba = 'chave'; }
  private rodadaAtual(): number { return this.c ? Math.min(this.c.atual, this.c.rodadas.length - 1) : 0; }
  private vestir(): void { de('camp-minha').innerHTML = uniforme(clube(de<HTMLSelectElement>('camp-time').value)); }
  private andar(r: Resultado | null): void { if (!this.c) return; this.guardar(!vivo(this.c) ? terminarSozinho(this.c) : fechar(this.c, r)); this.pintar(); }
  private recomecar(): void { if (!this.apaga && !this.c?.campeao) { this.apaga = true; this.pintar(); return; } this.apaga = false; this.c = null; encherTimes(de('camp-time'), [this.liga]); this.vestir(); this.pintar(); }
  private ir(): void {
    if (!this.c) { this.guardar(criar({ liga: this.liga, meu: de<HTMLSelectElement>('camp-time').value, semente: Math.floor(Math.random() * 2 ** 31), ...this.palco.ajustes(), ...(this.liga === 'brasil' ? { curta: this.curta } : {}) })); this.aba = 'tabela'; this.pintar(); return; }
    const p = proximo(this.c); if (p) this.palco.jogar(this.c, p); else if (this.c.campeao) this.recomecar(); else this.andar(null);
  }

  private pintar(): void {
    const c = this.c; de('camp-titulo').textContent = NOME_LIGA[this.liga]; de<HTMLImageElement>('camp-marca').src = `./emblemas/marca-${this.liga}.webp`; de('campeonato').classList.toggle('novo', !c); for (const id of ['camp-escolha']) de(id).hidden = !!c; for (const id of ['camp-agora', 'camp-quadro', 'camp-novo']) de(id).hidden = !c;
    const ir = de('camp-ir'), sim = de('camp-simular');
    if (!c) { sim.hidden = true; ir.textContent = 'Começar'; de('camp-resumo').textContent = RESUMO[this.liga]; const a = this.palco.ajustes(); de('camp-ajustes').textContent = `Dificuldade ${DIFICULDADES[a.nivel]!.nome}, ${a.minutos} minutos por tempo. Para mudar, volte à tela inicial.`; de('camp-duracao').hidden = this.liga !== 'brasil'; for (const b of document.querySelectorAll<HTMLElement>('#camp-duracao button')) b.setAttribute('aria-checked', String((b.dataset.curta === '1') === this.curta)); return; }
    const p = proximo(c), segue = vivo(c); sim.hidden = !p; de('camp-novo').textContent = this.apaga ? 'Apagar este e começar outro?' : 'Novo campeonato';
    ir.textContent = p ? 'Jogar' : c.campeao ? 'Novo campeonato' : segue ? 'Simular a rodada' : 'Simular até o fim'; de('camp-novo').hidden = !!c.campeao;
    de('camp-agora').innerHTML = p ? this.confronto(c, p) : c.campeao ? `<p class="fase">Campeão</p><div class="podio"><div class="camisa">${uniforme(clube(c.campeao))}</div><img src="./emblemas/taca-${c.liga}.webp" width="256" height="256" alt="Taça da competição"></div><h3>${clube(c.campeao).nome}</h3><p>${c.campeao === c.meu ? 'O título é seu!' : this.despedida(c)}</p>` : `<p class="fase">${c.rodadas[c.atual]!.nome}</p><div class="camisa">${uniforme(clube(c.meu))}</div><h3>${clube(c.meu).nome}</h3><p>${segue ? 'Seu time descansa nesta fase.' : this.despedida(c)}</p>`;
    const colunas = chave(c); for (const b of document.querySelectorAll<HTMLElement>('#camp-abas button')) { b.hidden = b.dataset.aba === 'chave' && !colunas.length; b.setAttribute('aria-checked', String(b.dataset.aba === this.aba)); }
    de('camp-rodada').hidden = this.aba !== 'jogos'; de('camp-rodada').querySelector('strong')!.textContent = c.rodadas[this.vista]!.nome; const lista = de('camp-lista'); lista.innerHTML = this.aba === 'jogos' ? this.jogos(c) : this.aba === 'chave' ? this.chave(c, colunas) : this.tabelas(c);
    lista.querySelector('.meu')?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
  private despedida(c: Campeonato): string { if (c.liga === 'brasil') return `Você terminou em ${tabela(c).findIndex((l) => l.id === c.meu) + 1}º lugar.`; const r = [...c.rodadas.slice(0, c.atual)].reverse().find((x) => x.jogos.some((j) => j.casa === c.meu || j.fora === c.meu)); return `Seu time parou aqui: ${r?.nome.split(',')[0] ?? ''}.`; }
  private confronto(c: Campeonato, p: Proximo): string {
    const lado = (id: string, eu: boolean): string => `<div><div class="camisa">${uniforme(clube(id))}</div><h3>${clube(id).nome}</h3><p>${eu ? 'Você' : 'Computador'}</p></div>`, nota = p.ida ? `Na ida: ${p.ida[0]} x ${p.ida[1]}` : p.decide ? 'Empate leva à prorrogação' : c.liga === 'nacoes' ? '' : p.casa ? 'Em casa' : 'Fora de casa';
    return `<p class="fase">${p.rodada.nome}</p><div class="frente">${lado(c.meu, true)}<b aria-hidden="true">x</b>${lado(p.adversario, false)}</div><p>${nota}</p>`;
  }
  private linhas(c: Campeonato, l: readonly Linha[], titulo: string): string {
    return `<table><caption>${titulo}</caption><thead><tr><th scope="col"></th><th scope="col">Time</th><th scope="col"><abbr title="Pontos">P</abbr></th><th scope="col"><abbr title="Jogos">J</abbr></th><th scope="col"><abbr title="Vitórias">V</abbr></th><th scope="col"><abbr title="Saldo de gols">SG</abbr></th></tr></thead><tbody>${l.map((x, i) => `<tr class="${FAIXAS[c.liga](i)}${x.id === c.meu ? ' meu' : ''}"><td>${i + 1}</td><th scope="row">${marca(clube(x.id))}${clube(x.id).nome}</th><td>${x.pts}</td><td>${x.j}</td><td>${x.v}</td><td>${x.gp - x.gc}</td></tr>`).join('')}</tbody></table>`;
  }
  private tabelas(c: Campeonato): string {
    if (c.liga !== 'nacoes') return this.linhas(c, tabela(c), 'Classificação');
    const g = tabelasDosGrupos(c).map((l, i) => ({ l, i })), meu = (x: { l: Linha[] }): number => (x.l.some((y) => y.id === c.meu) ? 0 : 1); return `<div class="grupos">${g.sort((a, b) => meu(a) - meu(b) || a.i - b.i).map(({ l, i }) => this.linhas(c, l, `Grupo ${String.fromCharCode(65 + i)}`)).join('')}</div>`;
  }
  private chave(c: Campeonato, l: readonly Coluna[]): string {
    const lado = (id: string, n: number | undefined, p: number | undefined, passou: string | null): string => `<div class="${passou && passou !== id ? 'caiu' : ''}">${marca(clube(id))}<span title="${clube(id).nome}">${clube(id).nome}</span><b>${n ?? ''}${p === undefined ? '' : ` <small>(${p})</small>`}</b></div>`;
    return `<div class="chave" style="--fases:${l.length}">${l.map((k) => `<section><h4>${k.nome}</h4><ol>${k.jogos.map((j) => (j ? `<li class="${j.a === c.meu || j.b === c.meu ? 'meu' : ''}">${lado(j.a, j.gols?.[0], j.pen?.[0], j.passou)}${lado(j.b, j.gols?.[1], j.pen?.[1], j.passou)}</li>` : '<li class="vaga"><div></div><div></div></li>')).join('')}</ol></section>`).join('')}</div>`;
  }
  private jogos(c: Campeonato): string {
    const r = c.rodadas[this.vista]!, gols = (j: Jogo): string => (j.gols ? `${j.gols[0]} x ${j.gols[1]}` : 'x'), l = [...r.jogos].sort((a, b) => (a.grupo ?? 0) - (b.grupo ?? 0));
    return `<ul class="jogos">${l.map((j) => `<li class="${j.casa === c.meu || j.fora === c.meu ? 'meu' : ''}"><span>${clube(j.casa).nome} ${marca(clube(j.casa))}</span><b>${gols(j)}</b><span>${marca(clube(j.fora))} ${clube(j.fora).nome}</span>${j.pen ? `<small>nos pênaltis, ${j.pen[0]} x ${j.pen[1]}</small>` : ''}</li>`).join('')}</ul>`;
  }
}
