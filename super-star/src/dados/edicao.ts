/** Nomes trocados por quem joga, guardados só neste aparelho. O texto é limpo aqui, antes de chegar a qualquer tela. */
import { plantel, type Jogador } from './plantel.ts';
import { abreviarTodos } from './abreviar.ts';
import { TIMES, type Ficha } from './times.ts';

export interface NomeDeTime { nome?: string; sigla?: string }
export interface Edicao { v: 1; times: Readonly<Record<string, NomeDeTime>>; jogadores: Readonly<Record<string, Readonly<Record<string, string>>>> }
export const VAZIA: Edicao = { v: 1, times: {}, jogadores: {} };
export const LIMITE = { time: 24, sigla: 3, jogador: 28 } as const;
const CHAVE = 'ssf-nomes', FICHAS = new Map(TIMES.map((t) => [t.id, t]));
/** Tira o que poderia virar marcação de página, junta espaços e corta no limite. */
export const limpar = (s: unknown, max: number): string => (typeof s === 'string' ? [...s.normalize('NFC').replace(/[<>&"`\p{C}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '');
const sigla = (s: unknown): string => limpar(s, 20).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, LIMITE.sigla);
const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

/** Campo vazio ou igual ao original volta ao nome de fábrica. */
export function trocarTime(e: Edicao, id: string, campo: keyof NomeDeTime, texto: string): Edicao {
  const f = FICHAS.get(id); if (!f) return e; const v = campo === 'nome' ? limpar(texto, LIMITE.time) : sigla(texto), { [campo]: _, ...resto } = e.times[id] ?? {}, novo: NomeDeTime = v && v !== f[campo] ? { ...resto, [campo]: v } : resto, { [id]: __, ...outros } = e.times;
  return { ...e, times: Object.keys(novo).length ? { ...outros, [id]: novo } : outros };
}
export function trocarJogador(e: Edicao, id: string, num: number, texto: string): Edicao {
  const f = FICHAS.get(id), j = f && plantel(f).find((x) => x.num === num); if (!j) return e; const v = limpar(texto, LIMITE.jogador), { [num]: _, ...resto } = e.jogadores[id] ?? {}, novo = v && v !== j.nome ? { ...resto, [num]: v } : resto, { [id]: __, ...outros } = e.jogadores;
  return { ...e, jogadores: Object.keys(novo).length ? { ...outros, [id]: novo } : outros };
}
export function restaurar(e: Edicao, id: string): Edicao { const { [id]: _, ...times } = e.times, { [id]: __, ...jogadores } = e.jogadores; return { ...e, times, jogadores }; }
export const comNomes = (t: Ficha, e: Edicao): Ficha => ({ ...t, ...e.times[t.id] });
/** O elenco com os nomes trocados, já abreviados de novo. */
export function elencoEditado(t: Ficha, e: Edicao): Jogador[] {
  const p = plantel(t), troca = e.jogadores[t.id]; if (!troca) return p; const nomes = p.map((j) => troca[j.num] ?? j.nome), curtos = abreviarTodos(nomes); return p.map((j, i) => ({ ...j, nome: nomes[i]!, curto: curtos[i]! }));
}
/** Refaz a edição a partir do que estava salvo, aceitando só times, números e textos que existem. */
export function conferir(x: unknown): Edicao {
  const { v, times, jogadores } = objeto(x); if (v !== 1) return VAZIA; let e = VAZIA;
  for (const [id, t] of Object.entries(objeto(times))) for (const campo of ['nome', 'sigla'] as const) { const s = objeto(t)[campo]; if (typeof s === 'string') e = trocarTime(e, id, campo, s); }
  for (const [id, l] of Object.entries(objeto(jogadores))) for (const [n, s] of Object.entries(objeto(l))) if (typeof s === 'string') e = trocarJogador(e, id, Number(n), s);
  return e;
}
export function abrirEdicao(onde: Pick<Storage, 'getItem'> = localStorage): Edicao { try { return conferir(JSON.parse(onde.getItem(CHAVE) ?? 'null')); } catch { return VAZIA; } }
export function salvarEdicao(e: Edicao, onde: Pick<Storage, 'setItem'> = localStorage): boolean { try { onde.setItem(CHAVE, JSON.stringify(e)); return true; } catch { return false; } }
