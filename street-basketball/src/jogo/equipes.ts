/** Atletas, duplas e quadras. Todos fictícios. Notas de 0 a 1. */
export interface Ficha {
  readonly id: string; readonly nome: string; readonly altura: number;
  readonly vel: number; readonly arremesso: number; readonly enterrada: number; readonly defesa: number;
}
export type DuplaId = 'alvorada' | 'vila' | 'mare' | 'trilho';
export type QuadraId = 'morro' | 'orla' | 'viaduto';
/** `cor` pinta o placar e `tinta` escreve sobre ela. */
export interface Dupla { readonly id: DuplaId; readonly nome: string; readonly cor: string; readonly tinta: string; readonly atletas: readonly [string, string] }
export interface Local { readonly id: QuadraId; readonly nome: string; readonly hora: string; readonly casa: DuplaId }

const f = (id: string, nome: string, altura: number, vel: number, arremesso: number, enterrada: number, defesa: number): Ficha => ({ id, nome, altura, vel, arremesso, enterrada, defesa });
export const FICHAS: Readonly<Record<string, Ficha>> = Object.fromEntries([
  f('duda', 'Duda', 1.78, 0.9, 0.88, 0.5, 0.65),
  f('tiao', 'Tião', 1.98, 0.6, 0.5, 0.95, 0.85),
  f('caju', 'Caju', 1.92, 0.78, 0.6, 0.86, 0.66),
  f('iris', 'Íris', 1.75, 0.88, 0.9, 0.45, 0.6),
  f('nando', 'Nando', 1.86, 0.84, 0.82, 0.74, 0.62),
  f('jussara', 'Jussara', 1.84, 0.76, 0.72, 0.7, 0.86),
  f('bento', 'Bento', 2.04, 0.58, 0.54, 1, 0.92),
  f('zeca', 'Zeca', 1.74, 1, 0.84, 0.5, 0.74),
].map((a) => [a.id, a]));
export const DUPLAS: readonly Dupla[] = [
  { id: 'alvorada', nome: 'Alvorada', cor: '#e2a321', tinta: '#10201f', atletas: ['duda', 'tiao'] },
  { id: 'vila', nome: 'Vila', cor: '#a81f35', tinta: '#f4ead5', atletas: ['iris', 'caju'] },
  { id: 'mare', nome: 'Maré', cor: '#24345f', tinta: '#ffffff', atletas: ['nando', 'jussara'] },
  { id: 'trilho', nome: 'Trilho', cor: '#7fc62e', tinta: '#10140c', atletas: ['zeca', 'bento'] },
];
/** Na ordem do campeonato. `casa` é a dupla que joga em cada quadra. */
export const LOCAIS: readonly Local[] = [
  { id: 'morro', nome: 'Morro', hora: 'fim de tarde', casa: 'vila' },
  { id: 'orla', nome: 'Orla', hora: 'meio-dia', casa: 'mare' },
  { id: 'viaduto', nome: 'Viaduto', hora: 'noite de chuva', casa: 'trilho' },
];
export const ficha = (id: string): Ficha => { const a = FICHAS[id]; if (!a) throw new Error(`Atleta desconhecido: ${id}`); return a; };
export const dupla = (id: DuplaId): Dupla => DUPLAS.find((d) => d.id === id)!;
export const local = (id: QuadraId): Local => LOCAIS.find((l) => l.id === id)!;
/** Quem espera na quadra. Se for a própria dupla do jogador, a Alvorada ocupa o lugar dela. */
export const rival = (minha: DuplaId, onde: QuadraId): DuplaId => { const c = local(onde).casa; return c === minha ? 'alvorada' : c; };
