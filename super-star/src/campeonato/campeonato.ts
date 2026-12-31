/** O andamento de um campeonato. Cada função devolve um estado novo. */
import { NOME_LIGA, TIMES, type Liga } from '../dados/times.ts';
import { criarSorte } from '../jogo/campo.ts';
import { cruzar, grupos, ligaDeOito, embaralhar, returno, turno } from './sorteio.ts';
import { classificar, ordenarEntreGrupos } from './tabela.ts';
import type { Ajustes, Campeonato, Jogo, Linha, Placar, Resultado, Rodada } from './tipos.ts';

const FORCA = new Map(TIMES.map((t) => [t.id, t.forca]));
export const participantes = (liga: Liga): string[] => TIMES.filter((t) => t.liga === liga).sort((a, b) => b.forca - a.forca).map((t) => t.id);
const FASES: Readonly<Record<number, string>> = { 16: 'Fase de 32', 8: 'Oitavas de final', 4: 'Quartas de final', 2: 'Semifinal', 1: 'Final' };
const rodadasDe = (l: readonly (readonly Jogo[])[], nome: (i: number) => string): Rodada[] => l.map((jogos, i) => ({ nome: nome(i), fase: 'liga', jogos }));

export function criar(a: Ajustes): Campeonato {
  const ids = participantes(a.liga), r = criarSorte(a.semente); if (!ids.includes(a.meu)) throw new Error(`${a.meu} não disputa ${NOME_LIGA[a.liga]}`);
  const rodadas = a.liga === 'brasil' ? (() => { const t = turno(embaralhar(ids, r)); return rodadasDe(a.curta ? t : [...t, ...returno(t)], (i) => `Rodada ${i + 1}`); })()
    : a.liga === 'europa' ? rodadasDe(ligaDeOito(ids, a.semente), (i) => `Rodada ${i + 1}`)
    : (() => { const t = grupos(ids, r).map((g, grupo) => turno(g).map((l) => l.map((j) => ({ ...j, grupo })))); return rodadasDe([0, 1, 2].map((k) => t.flatMap((g) => g[k]!)), (i) => `Grupos, rodada ${i + 1}`); })();
  return { ...a, v: 1, rodadas, atual: 0, campeao: null };
}

const daLiga = (c: Campeonato): Jogo[] => c.rodadas.filter((r) => r.fase === 'liga').flatMap((r) => r.jogos);
export const tabela = (c: Campeonato): Linha[] => classificar(c.liga, participantes(c.liga), daLiga(c), c.semente);
/** Os doze grupos, na ordem do sorteio. */
export function tabelasDosGrupos(c: Campeonato): Linha[][] {
  const jogos = daLiga(c); return Array.from({ length: 12 }, (_, g) => { const l = jogos.filter((j) => j.grupo === g); return classificar(c.liga, [...new Set(l.flatMap((j) => [j.casa, j.fora]))], l, c.semente); });
}

/** Gols do primeiro jogo, do ponto de vista de quem joga em casa agora. */
export function golsDaIda(c: Campeonato, r: Rodada, j: Jogo): Placar | null {
  if (r.ida === undefined) return null; const i = c.rodadas[r.ida]!.jogos.find((x) => x.casa === j.fora && x.fora === j.casa); return i?.gols ? [i.gols[1], i.gols[0]] : null;
}
export function vencedor(c: Campeonato, r: Rodada, j: Jogo): string {
  const [a, b] = j.gols!, [x, y] = golsDaIda(c, r, j) ?? [0, 0], d = a + x - b - y || (j.pen ? j.pen[0] - j.pen[1] : 0); if (!d) throw new Error('Mata-mata sem vencedor.'); return d > 0 ? j.casa : j.fora;
}

const quantos = (media: number, r: () => number): number => { let p = Math.exp(-media), s = p, n = 0; const u = r(); while (u > s && n < 9) { n++; p *= media / n; s += p; } return n; };
export function simular(casa: string, fora: string, r: () => number, neutro = false): Placar {
  const d = (FORCA.get(casa)! - FORCA.get(fora)!) * 4 + (neutro ? 0 : 0.13); return [quantos(1.32 * Math.exp(d), r), quantos(1.32 * Math.exp(-d), r)];
}
function penaltis(r: () => number): Placar { const a = 3 + Math.floor(r() * 3); return r() < 0.5 ? [a, a - 1] : [a - 1, a]; }
function resolver(c: Campeonato, rod: Rodada, j: Jogo, r: () => number, meu: Resultado | null): Jogo {
  if (meu) return { ...j, ...meu };
  let gols = simular(j.casa, j.fora, r, c.liga === 'nacoes' || rod.nome === 'Final'); if (rod.fase !== 'mata') return { ...j, gols };
  const [x, y] = golsDaIda(c, rod, j) ?? [0, 0], igual = (): boolean => gols[0] + x === gols[1] + y;
  if (igual()) { const [a, b] = simular(j.casa, j.fora, r, true); gols = [gols[0] + Math.floor(a / 2), gols[1] + Math.floor(b / 2)]; }   // Prorrogação.
  return igual() ? { ...j, gols, pen: penaltis(r) } : { ...j, gols };
}

export interface Proximo { jogo: Jogo; rodada: Rodada; /** Sou o mandante. */ casa: boolean; adversario: string; /** Precisa sair um vencedor. */ decide: boolean; /** Gols da ida: meus e do adversário. */ ida: Placar | null }
/** Meu jogo nesta rodada, ou nulo quando já caí ou estou de folga. */
export function proximo(c: Campeonato): Proximo | null {
  const rodada = c.rodadas[c.atual]; if (!rodada || c.campeao) return null; const jogo = rodada.jogos.find((j) => j.casa === c.meu || j.fora === c.meu); if (!jogo) return null;
  const casa = jogo.casa === c.meu, g = golsDaIda(c, rodada, jogo); return { jogo, rodada, casa, adversario: casa ? jogo.fora : jogo.casa, decide: rodada.fase === 'mata', ida: g && (casa ? g : [g[1], g[0]]) };
}
/** Fecha a rodada: o meu resultado entra como foi, e os outros jogos são simulados. `meus` traz os meus gols primeiro. */
export function fechar(c: Campeonato, meus: Resultado | null): Campeonato {
  const rodada = c.rodadas[c.atual]; if (!rodada || c.campeao) return c; const p = proximo(c), r = criarSorte(c.semente + (c.atual + 1) * 10007), vira = ([a, b]: Placar): Placar => (p!.casa ? [a, b] : [b, a]);
  const meu: Resultado | null = p && meus ? { gols: vira(meus.gols), ...(meus.pen ? { pen: vira(meus.pen) } : {}) } : null;
  const feita: Rodada = { ...rodada, jogos: rodada.jogos.map((j) => resolver(c, rodada, j, r, j === p?.jogo ? meu : null)) }, novo: Campeonato = { ...c, rodadas: c.rodadas.map((x, i) => (i === c.atual ? feita : x)), atual: c.atual + 1 };
  if (p && meu && p.decide) vencedor(novo, feita, feita.jogos.find((j) => j.casa === p.jogo.casa)!);   // Recusa empate em jogo que decide.
  return novo.atual < novo.rodadas.length ? novo : seguinte(novo, feita);
}

const idaEVolta = (c: Campeonato, nome: string, pares: readonly (readonly [string, string])[]): Rodada[] => [{ nome: `${nome}, ida`, fase: 'ida', jogos: pares.map(([melhor, outro]) => ({ casa: outro, fora: melhor })) }, { nome: `${nome}, volta`, fase: 'mata', ida: c.rodadas.length, jogos: pares.map(([casa, fora]) => ({ casa, fora })) }];
const CHAVE_DE_OITO = [1, 8, 4, 5, 2, 7, 3, 6];
/** A rodada acabou e não há outra marcada: monta a próxima fase ou coroa o campeão. */
function seguinte(c: Campeonato, feita: Rodada): Campeonato {
  if (c.liga === 'brasil') return { ...c, campeao: tabela(c)[0]!.id };
  const mais = (r: readonly Rodada[]): Campeonato => ({ ...c, rodadas: [...c.rodadas, ...r] });
  if (feita.fase === 'liga') {
    if (c.liga === 'europa') { const t = tabela(c).map((l) => l.id); return mais(idaEVolta(c, 'Repescagem', CHAVE_DE_OITO.map((s) => [t[16 - s]!, t[15 + s]!] as const))); }
    const g = tabelasDosGrupos(c), de = new Map(g.flatMap((l, i) => l.map((x) => [x.id, i] as const))), lugar = (k: number): string[] => ordenarEntreGrupos(g.map((l) => l[k]!), c.semente).map((l) => l.id), segundos = lugar(1);
    return mais([{ nome: FASES[16]!, fase: 'mata', jogos: cruzar([...lugar(0), ...segundos.slice(0, 4)], [...segundos.slice(4), ...lugar(2).slice(0, 8)], de) }]);
  }
  const passam = feita.jogos.map((j) => vencedor(c, feita, j)); if (passam.length === 1) return { ...c, campeao: passam[0]! };
  if (c.liga === 'nacoes') return mais([{ nome: FASES[passam.length / 2]!, fase: 'mata', jogos: aosPares(passam).map(([casa, fora]) => ({ casa, fora })) }]);
  const t = tabela(c).map((l) => l.id), melhor = ([a, b]: readonly [string, string]): readonly [string, string] => (t.indexOf(a) < t.indexOf(b) ? [a, b] : [b, a]);
  if (feita.nome.startsWith('Repescagem')) return mais(idaEVolta(c, FASES[8]!, CHAVE_DE_OITO.map((s, i) => [t[s - 1]!, passam[i]!] as const)));
  if (passam.length === 2) return mais([{ nome: FASES[1]!, fase: 'mata', jogos: [{ casa: passam[0]!, fora: passam[1]! }] }]);
  return mais(idaEVolta(c, FASES[passam.length / 2]!, aosPares(passam).map(melhor)));
}
const aosPares = (l: readonly string[]): (readonly [string, string])[] => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2]!, l[i * 2 + 1]!] as const);

/** Ainda tenho jogo pela frente. */
export function vivo(c: Campeonato): boolean {
  if (c.campeao) return c.campeao === c.meu; const r = c.rodadas[c.atual]!; if (r.fase === 'liga' || r.jogos.some((j) => j.casa === c.meu || j.fora === c.meu)) return true;
  // Os oito primeiros da liga europeia descansam na repescagem.
  return c.liga === 'europa' && r.nome.startsWith('Repescagem') && tabela(c).findIndex((l) => l.id === c.meu) < 8;
}
/** Leva o campeonato até o fim sem mim. */
export function terminarSozinho(c: Campeonato): Campeonato { let x = c; while (!x.campeao) x = fechar(x, null); return x; }
