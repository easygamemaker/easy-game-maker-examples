/** O uniforme desenhado e a lista de times para escolher. */
import { NOME_LIGA, type Liga } from '../dados/times.ts';
import { CLUBES, type Clube } from '../jogo/clubes.ts';

/** Desenho da camisa do clube, com calção. */
export function camisa(c: Clube): string {
  return `<svg viewBox="0 0 200 210" role="img" aria-label="Uniforme: ${c.nome}"><path d="M66 18 22 42 6 92l34 12 8-22v84h104V82l8 22 34-12-16-50-44-24c-6 14-20 20-34 20S72 32 66 18Z" fill="${c.camisa}"/><path d="M66 18c6 14 20 20 34 20s28-6 34-20l-9-4c-4 9-13 14-25 14s-21-5-25-14ZM6 92l34 12 3-9L9 83Zm188 0-34 12-3-9 34-12Z" fill="${c.detalhe}"/><text x="100" y="124" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="58" fill="${c.detalhe}">10</text><path d="M50 170h100l8 38h-52l-6-22-6 22H42Z" fill="${c.calcao}"/></svg>`;
}
/** O escudo do clube ou a bandeira do país. */
const figura = (c: Clube, lado: number): string => `<img src="./emblemas/${c.id}.webp" width="${lado}" height="${lado}" alt="" decoding="async">`;
/** O uniforme com o emblema e a sigla ao lado. */
export const uniforme = (c: Clube): string => `${camisa(c)}<div class="emblema">${figura(c, 128)}<b>${c.sigla}</b></div>`;
/** Marca pequena, para tabelas e chave. */
export const marca = (c: Clube): string => figura(c, 24);
/** Enche a lista com os times, separados por competição e em ordem alfabética. */
export function encherTimes(s: HTMLSelectElement, ligas: readonly Liga[]): void {
  s.replaceChildren(...ligas.map((l) => { const g = document.createElement('optgroup'); g.label = NOME_LIGA[l]; g.append(...CLUBES.filter((c) => c.liga === l).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((c) => new Option(c.nome, c.id))); return g; }));
}
