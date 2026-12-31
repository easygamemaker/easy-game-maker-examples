/** Início, pausa, intervalo, fim e lista de comandos. */
import { MODOS, NOME_CAMERA, type Modo } from '../cena/camera.ts';
import { CLIMAS, ESTADIOS, NOME_CLIMA, NOME_ESTADIO, type NomeClima, type NomeEstadio } from '../jogo/sede.ts';
import { CLUBES, type Clube } from '../jogo/clubes.ts';
import { DIFICULDADES } from '../jogo/partida.ts';
import { convertidos } from '../jogo/disputa.ts';
import type { Partida } from '../jogo/tipos.ts';
import type { Liga } from '../dados/times.ts';
import { encherTimes, uniforme } from './camisa.ts';
import { TelaNomes } from './nomes.ts';

export interface Escolha { meu: number; dele: number; nivel: number; minutos: number; camera: Modo; estadio: NomeEstadio | 'mandante'; clima: NomeClima }
export interface Palco { mudou(e: Escolha): void; comecar(e: Escolha): void; pausar(sim: boolean): void; refazer(): void; sair(): void; seguir(): void; mudo(sim: boolean): void; narrar(sim: boolean): void; campeonato(l: Liga): void; entrar(): void }
type Nome = 'abertura' | 'inicio' | 'nomes' | 'campeonato' | 'jogo' | 'pausa' | 'resumo' | 'comandos';
const de = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export const MINUTOS = [2, 3, 4, 6] as const;

const COMANDOS = [['W A S D ou setas', 'Analógico', 'Conduzir', 'Correr'], ['J', 'A', 'Passe (segure para mais força)', 'Trocar de jogador'], ['K', 'B', 'Chute (segure para mais força; de novo no contato, na falta e no pênalti)', 'Bote'], ['L', 'X', 'Lançamento ou cruzamento', 'Carrinho'], ['I', 'Y', 'Bola enfiada', 'Goleiro sai do gol'], ['Shift', 'RT', 'Arrancada', 'Arrancada'], ['U', 'RB', 'Drible (na falta, troca o efeito)', ''], ['O', 'LB', '', 'Tesoura (falta dura)'], ['P', 'LT', 'Cavar a falta', ''], ['C', 'Select', 'Mudar a câmera', 'Mudar a câmera'], ['Esc', 'Start', 'Pausa', 'Pausa']];
const PARES: readonly [string, (m: Partida, t: 0 | 1) => string][] = [
  ['Posse de bola', (m, t) => { const s = m.numeros[0].posse + m.numeros[1].posse || 1; return `${Math.round((m.numeros[t].posse / s) * 100)}%`; }], ['Finalizações', (m, t) => String(m.numeros[t].chutes)], ['No gol', (m, t) => String(m.numeros[t].noGol)], ['Passes certos', (m, t) => `${m.numeros[t].certos} de ${m.numeros[t].passes}`], ['Escanteios', (m, t) => String(m.numeros[t].escanteios)], ['Impedimentos', (m, t) => String(m.numeros[t].impedimentos)], ['Faltas', (m, t) => String(m.numeros[t].faltas)], ['Defesas', (m, t) => String(m.numeros[t].defesas)]];

export class Telas {
  atual: Nome = 'abertura'; private volta: Nome = 'inicio'; private som = true; private readonly fecharNomes: () => void;
  constructor(private e: Escolha, private readonly palco: Palco) {
    // Antes de tudo: é aqui que os nomes trocados neste aparelho entram no jogo.
    const nomes = new TelaNomes(() => { for (const s of document.querySelectorAll<HTMLSelectElement>('.clube select')) encherTimes(s, ['brasil', 'europa', 'nacoes']); this.mostrarClubes(); palco.mudou(this.e); this.abrir('inicio'); }); this.fecharNomes = () => nomes.fechar(); de('ver-nomes').onclick = () => { this.abrir('nomes'); nomes.mostrar(CLUBES[this.e.meu]!.id); };
    const opcoes = <T,>(id: string, l: readonly (readonly [T, string])[], agora: () => T, poe: (v: T) => void): void => { const f = de(id), bs = l.map(([v, n]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = n; b.onclick = () => { poe(v); marca(); this.palco.mudou(this.e); }; f.append(b); return [v, b] as const; }), marca = (): void => { for (const [v, b] of bs) b.setAttribute('aria-checked', String(v === agora())); }; marca(); };
    opcoes('niveis', DIFICULDADES.map((d, i) => [i, d.nome] as const), () => this.e.nivel, (nivel) => { this.e = { ...this.e, nivel }; }); opcoes('tempos', MINUTOS.map((n) => [n, String(n)] as const), () => this.e.minutos, (minutos) => { this.e = { ...this.e, minutos }; }); opcoes('cameras', MODOS.map((n) => [n, NOME_CAMERA[n]] as const), () => this.e.camera, (camera) => { this.e = { ...this.e, camera }; });
    opcoes<Escolha['estadio']>('estadios', [['mandante', 'O do seu time'], ...ESTADIOS.map((n) => [n, NOME_ESTADIO[n]] as const)], () => this.e.estadio, (estadio) => { this.e = { ...this.e, estadio }; }); opcoes('climas', CLIMAS.map((n) => [n, NOME_CLIMA[n]] as const), () => this.e.clima, (clima) => { this.e = { ...this.e, clima }; });
    for (const [classe, campo, outro] of [['casa', 'meu', 'dele'], ['fora', 'dele', 'meu']] as const) {
      const lista = document.querySelector<HTMLSelectElement>(`.${classe} select`)!, poe = (i: number): void => { const troca = i === this.e[outro]; this.e = { ...this.e, ...(troca ? { [outro]: this.e[campo] } : {}), [campo]: i }; this.mostrarClubes(); this.palco.mudou(this.e); }; encherTimes(lista, ['brasil', 'europa', 'nacoes']);
      lista.onchange = () => poe(CLUBES.findIndex((c) => c.id === lista.value)); for (const b of document.querySelectorAll<HTMLElement>(`.${classe} .seta`)) b.onclick = () => { const n = lista.options.length; let i = (lista.selectedIndex + Number(b.dataset.vai) + n) % n; if (lista.options[i]!.value === CLUBES[this.e[outro]]!.id) i = (i + Number(b.dataset.vai) + n) % n; poe(CLUBES.findIndex((c) => c.id === lista.options[i]!.value)); };
    }
    for (const b of document.querySelectorAll<HTMLElement>('#modos [data-liga]')) b.onclick = () => { this.abrir('campeonato'); palco.campeonato(b.dataset.liga as Liga); };
    this.mostrarClubes(); de('tabela-comandos').querySelector('tbody')!.innerHTML = COMANDOS.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
    de('entrar').onclick = () => this.entrar(); de('entrar').focus({ preventScroll: true });
    de('jogar').onclick = () => { this.abrir('jogo'); palco.comecar(this.e); }; de('ver-comandos').onclick = () => this.abrir('comandos'); de('fechar-comandos').onclick = () => this.abrir(this.volta);
    de('pausar').onclick = () => this.pausar(); de('continuar').onclick = () => this.continuar(); de('refazer').onclick = () => { this.abrir('jogo'); palco.refazer(); }; for (const id of ['sair', 'resumo-sair']) de(id).onclick = () => { this.abrir('inicio'); palco.sair(); };
    de('narracao').onclick = () => { const sim = de('narracao').getAttribute('aria-checked') !== 'true'; this.narra(sim); palco.narrar(sim); }; de('mudo').onclick = () => { this.som = !this.som; de('mudo').setAttribute('aria-checked', String(this.som)); palco.mudo(!this.som); }; de('seguir').onclick = () => { this.abrir('jogo'); palco.seguir(); };
  }
  get escolha(): Escolha { return this.e; }
  private mostrarClubes(): void { for (const [classe, i] of [['casa', this.e.meu], ['fora', this.e.dele]] as const) { const c = CLUBES[i]!, d = document.querySelector(`.${classe}`)!; d.querySelector('.camisa')!.innerHTML = uniforme(c); d.querySelector('select')!.value = c.id; } }
  abrir(n: Nome): void { if (n === 'comandos') this.volta = this.atual; this.atual = n; if (n !== 'abertura') de<HTMLVideoElement>('filme').pause(); for (const id of ['abertura', 'inicio', 'nomes', 'campeonato', 'jogo', 'pausa', 'resumo', 'comandos'] as const) de(id).hidden = id !== n && !(id === 'jogo' && n === 'pausa'); (document.querySelector<HTMLElement>(`#${n} .vai`))?.focus({ preventScroll: true }); }
  pronto(): void { const b = de<HTMLButtonElement>('jogar'); b.disabled = false; b.textContent = 'Jogar'; if (this.atual === 'inicio') b.focus({ preventScroll: true }); }
  /** Sai do vídeo de abertura para a escolha do jogo. */
  private entrar(): void { this.abrir('inicio'); this.palco.entrar(); }
  /** Em aparelho fraco, ou para quem pede menos movimento, a abertura fica só na foto. */
  semFilme(): void { const v = de<HTMLVideoElement>('filme'); v.removeAttribute('autoplay'); v.pause(); }
  narra(sim: boolean): void { de('narracao').setAttribute('aria-checked', String(sim)); }
  falha(texto: string): void { this.abrir('inicio'); const p = de('falha'); p.hidden = false; p.textContent = texto; }
  pausar(): void { if (this.atual !== 'jogo') return; this.abrir('pausa'); this.palco.pausar(true); }
  continuar(): void { this.abrir('jogo'); this.palco.pausar(false); }
  escapar(): void { if (this.atual === 'abertura') this.entrar(); else if (this.atual === 'jogo') this.pausar(); else if (this.atual === 'pausa') this.continuar(); else if (this.atual === 'comandos') this.abrir(this.volta); else if (this.atual === 'campeonato') this.abrir('inicio'); else if (this.atual === 'nomes') this.fecharNomes(); }
  /** `torneio`: a partida vale por um campeonato, e a saída volta para ele. */
  resumir(m: Partida, a: Clube, b: Clube, torneio: boolean): void {
    const fim = m.fase === 'fim', [x, y] = m.placar, d = m.disputa, pen = d ? d.feitos.map(convertidos) : null, venci = d ? d.vencedor === 0 : x > y, [titulo, botao] = PARADA[m.metade];
    de('resumo-titulo').textContent = !fim ? titulo : venci ? 'Vitória' : x === y && !d ? 'Empate' : 'Derrota'; de('resumo-placar').textContent = `${a.nome} ${x} x ${y} ${b.nome}${pen ? `, ${pen[0]} x ${pen[1]} nos pênaltis` : ''}`;
    de('numeros').innerHTML = PARES.map(([n, f]) => `<tr><td>${f(m, 0)}</td><td>${n}</td><td>${f(m, 1)}</td></tr>`).join(''); de('seguir').textContent = !fim ? botao : torneio ? 'Continuar o campeonato' : 'Jogar de novo'; de('resumo-sair').hidden = torneio; this.abrir('resumo');
  }
}
/** O que vem depois de cada tempo. */
const PARADA: Readonly<Record<Partida['metade'], readonly [string, string]>> = { 1: ['Intervalo', 'Segundo tempo'], 2: ['Tudo igual', 'Jogar a prorrogação'], 3: ['Prorrogação', 'Último tempo'], 4: ['Pênaltis', 'Cobrar os pênaltis'] };
