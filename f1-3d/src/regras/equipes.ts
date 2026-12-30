/** Equipes e pilotos inventados. As quatro primeiras podem ser escolhidas; as duas últimas só competem. */
export type EquipeId = 'solaris' | 'rubra' | 'maralto' | 'verdeluz' | 'grafite' | 'alvor';
export interface Piloto { readonly nome: string; readonly numero: number; /** De 0 a 1. */ readonly ritmo: number; readonly ousadia: number; readonly erro: number }
export interface Equipe {
  readonly id: EquipeId; readonly nome: string; readonly cor: string; readonly tinta: string; readonly detalhe: string;
  readonly notas: { readonly velocidade: number; readonly curva: number; readonly pneus: number; readonly boxes: number };
  readonly pilotos: readonly [Piloto, Piloto];
}
export const EQUIPES: readonly Equipe[] = [
  { id: 'solaris', nome: 'Solaris', cor: '#ee9a0c', tinta: '#15171c', detalhe: '#15171c', notas: { velocidade: 0.8, curva: 0.75, pneus: 0.7, boxes: 0.9 }, pilotos: [{ nome: 'Lia Moura', numero: 27, ritmo: 0.86, ousadia: 0.6, erro: 0.2 }, { nome: 'Teo Barros', numero: 72, ritmo: 0.78, ousadia: 0.8, erro: 0.35 }] },
  { id: 'rubra', nome: 'Rubra', cor: '#a31a33', tinta: '#f6ece0', detalhe: '#f6ece0', notas: { velocidade: 0.95, curva: 0.65, pneus: 0.6, boxes: 0.75 }, pilotos: [{ nome: 'Caio Ferraz', numero: 8, ritmo: 0.9, ousadia: 0.9, erro: 0.35 }, { nome: 'Nina Sato', numero: 80, ritmo: 0.8, ousadia: 0.5, erro: 0.15 }] },
  { id: 'maralto', nome: 'Maralto', cor: '#1f3f8f', tinta: '#f4f6fb', detalhe: '#58d0f0', notas: { velocidade: 0.7, curva: 0.9, pneus: 0.8, boxes: 0.7 }, pilotos: [{ nome: 'Ivo Prates', numero: 14, ritmo: 0.88, ousadia: 0.4, erro: 0.1 }, { nome: 'Dora Lins', numero: 41, ritmo: 0.77, ousadia: 0.7, erro: 0.3 }] },
  { id: 'verdeluz', nome: 'Verdeluz', cor: '#3f9a35', tinta: '#101512', detalhe: '#101512', notas: { velocidade: 0.65, curva: 0.8, pneus: 0.95, boxes: 0.8 }, pilotos: [{ nome: 'Breno Paz', numero: 33, ritmo: 0.82, ousadia: 0.6, erro: 0.2 }, { nome: 'Yara Couto', numero: 63, ritmo: 0.83, ousadia: 0.7, erro: 0.25 }] },
  { id: 'grafite', nome: 'Grafite', cor: '#4a4f57', tinta: '#ffffff', detalhe: '#ff5a2a', notas: { velocidade: 0.7, curva: 0.6, pneus: 0.7, boxes: 0.6 }, pilotos: [{ nome: 'Otto Vidal', numero: 19, ritmo: 0.7, ousadia: 0.7, erro: 0.4 }, { nome: 'Rita Alves', numero: 91, ritmo: 0.68, ousadia: 0.4, erro: 0.25 }] },
  { id: 'alvor', nome: 'Alvor', cor: '#d9dde2', tinta: '#15171c', detalhe: '#d43f8d', notas: { velocidade: 0.6, curva: 0.7, pneus: 0.65, boxes: 0.65 }, pilotos: [{ nome: 'Gil Rocha', numero: 5, ritmo: 0.66, ousadia: 0.8, erro: 0.45 }, { nome: 'Mel Duarte', numero: 50, ritmo: 0.7, ousadia: 0.5, erro: 0.3 }] },
];
export const ESCOLHIVEIS = EQUIPES.slice(0, 4);
export const equipe = (id: EquipeId): Equipe => EQUIPES.find((e) => e.id === id)!;
/** Número de 0 a 11 de cada carro: equipe vezes dois, mais o piloto. */
export const idDoCarro = (id: EquipeId, piloto: 0 | 1): number => EQUIPES.findIndex((e) => e.id === id) * 2 + piloto;
export const donoDoCarro = (carro: number): { equipe: Equipe; piloto: Piloto } => { const e = EQUIPES[Math.floor(carro / 2)]!; return { equipe: e, piloto: e.pilotos[(carro % 2) as 0 | 1] }; };
