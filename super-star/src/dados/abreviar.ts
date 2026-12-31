/** Nome curto no estilo "R. Carlos". */
const PARTICULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'di', 'del', 'della', 'la', 'le', 'van', 'von', 'der', 'den', 'ter', 'ten', 'el', 'al', 'bin', 'ben']);
const FILHOS: Readonly<Record<string, string>> = { júnior: 'Jr.', junior: 'Jr.', 'jr.': 'Jr.', jr: 'Jr.', filho: 'Fº', neto: 'Neto' };

/** `letras` diz quantas letras do primeiro nome aparecem: com nomes iguais no time, uma só não basta. */
export function abreviar(completo: string, letras = 1): string {
  const p = completo.trim().split(/\s+/).filter(Boolean); if (p.length < 2) return p[0] ?? '';
  const filho = p.length > 2 ? FILHOS[p.at(-1)!.toLowerCase()] : undefined, fim = filho ? p.length - 1 : p.length;
  let i = fim - 1; while (i > 1 && PARTICULAS.has(p[i - 1]!.toLowerCase())) i--;
  return `${[...p[0]!].slice(0, letras).join('')}. ${p.slice(i, fim).join(' ')}${filho ? ` ${filho}` : ''}`;
}
/** Abrevia um elenco inteiro sem deixar dois nomes iguais. */
export function abreviarTodos(nomes: readonly string[]): string[] {
  const curto = nomes.map((n) => abreviar(n)), usados = new Set<string>();
  return nomes.map((n, i) => {
    let c = curto[i]!; const repete = curto.filter((x) => x === c).length > 1;
    if (repete) for (let k = 2; k <= n.length; k++) { c = abreviar(n, k); if (!nomes.some((o, j) => j !== i && abreviar(o, k) === c)) break; }
    for (let k = 2; usados.has(c); k++) c = `${curto[i]!} ${k}`;
    usados.add(c); return c;
  });
}
