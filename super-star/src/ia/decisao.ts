/** O que o jogador sem comando humano faz com a bola. */
import { aoSegmento, CAMPO, limitar } from '../jogo/campo.ts';
import { ativos, chance, linhaLimpa, pressao } from '../jogo/chutes.ts';
import { distancia, frenteDe } from '../jogo/corpo.ts';
import { linhaImpedimento } from '../jogo/regras.ts';
import type { Atleta, Partida } from '../jogo/tipos.ts';

const espaco = (m: Partida, time: number, x: number, z: number): number => { let d = 12; for (const q of m.atletas) if (q.time !== time && !q.expulso) d = Math.min(d, Math.hypot(q.x - x, q.z - z)); return d; };

/** A melhor de doze direções para conduzir. */
function rumoLivre(m: Partida, p: Atleta, aqui: number): { nota: number; ang: number } {
  const s = m.sentido[p.time], f = frenteDe(p), base = Math.atan2(f.x, f.z); let nota = -9, ang = 0;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = p.x + Math.sin(a) * 6, z = p.z + Math.cos(a) * 6; if (Math.abs(x) > CAMPO.meioX - 1.5 || Math.abs(z) > CAMPO.meioZ - 1.5) continue; const n = Math.min(espaco(m, p.time, x, z), espaco(m, p.time, (x + p.x) / 2, (z + p.z) / 2) * 1.5, 8) * 0.05 + (x - p.x) * s * 0.034 + (chance(m, p.time, x, z) - aqui) * 1.1 + Math.cos(a - base) * 0.05 + (m.sorte() - 0.5) * 0.05 * m.dif[p.time].erro; if (n > nota) { nota = n; ang = a; } }
  return { nota, ang };
}
/** Assim que domina, já sai para o lado livre enquanto pensa no próximo lance. */
export function sair(m: Partida, p: Atleta): void { const { ang } = rumoLivre(m, p, chance(m, p.time, p.x, p.z)); p.cmd = { mx: Math.sin(ang), mz: Math.cos(ang), corre: false, encara: false }; }

export function decidir(m: Partida, p: Atleta): void {
  const s = m.sentido[p.time], dif = m.dif[p.time], r = m.sorte, aperto = pressao(m, p), aqui = chance(m, p.time, p.x, p.z), erro = (): number => (r() - 0.5) * 0.14 * dif.erro;
  p.pensa = dif.pensa * (0.7 + r() * 0.6);
  // Chute: chance do lugar, menos quem está na frente.
  const gx = s * CAMPO.meioX; let tapa = 0; for (const q of m.atletas) if (q.time !== p.time && !q.goleiro && !q.expulso) { const a = aoSegmento(q.x, q.z, p.x, p.z, gx, 0); if (a.f > 0.03 && a.f < 0.8 && a.d < 0.9) tapa++; }
  const nChute = 0.12 + aqui * 3 * Math.pow(0.68, tapa) + erro() - (aqui < 0.05 ? 0.5 : 0);
  // Passes.
  let melhor: Atleta | null = null, nPasse = -9, tipo: 'passe' | 'enfiada' | 'lancamento' = 'passe'; const linha = linhaImpedimento(m, p.time);
  for (const q of ativos(m, p.time)) {
    if (q === p || (q.goleiro && aperto < 0.6)) continue; const d = distancia(p, q); if (d < 4 || d > 45) continue; if (q.x * s > Math.max(linha, m.bola.x * s) + 0.1) continue;
    const limpa = linhaLimpa(m, p, q.x, q.z), livre = espaco(m, p.time, q.x, q.z), avanca = (q.x - p.x) * s, valor = chance(m, p.time, q.x, q.z);
    if (d < 32) { const n = 0.1 + limpa * 0.42 - (1 - limpa) * 0.5 + Math.min(livre, 8) * 0.026 + (avanca > 0 ? avanca * 0.017 : avanca * 0.02) + (valor - aqui) * 1.4 - (d > 24 ? 0.1 : 0) + erro(); if (n > nPasse) { nPasse = n; melhor = q; tipo = 'passe'; } }
    // Enfiada: o companheiro já corre para o gol e há espaço nas costas da defesa.
    const fx = q.x + s * 11, fz = q.z * 0.94; if (avanca > 2 && d < 30 && fx * s < 49 && q.papel >= 6 && fx * s > linha) { const n = linhaLimpa(m, p, fx, fz) * 0.5 + Math.min(espaco(m, p.time, fx, fz), 9) * 0.025 + chance(m, p.time, fx, fz) * 1.2 + 0.06 + avanca * 0.004 + erro(); if (n > nPasse) { nPasse = n; melhor = q; tipo = 'enfiada'; } }
    if (d > 20) { const cruza = p.x * s > 32 && Math.abs(p.z) > 14 && q.x * s > 38 && Math.abs(q.z) < 11, n = Math.min(livre, 9) * 0.03 + avanca * 0.005 + (cruza ? 0.42 : -0.08) + erro(); if (n > nPasse) { nPasse = n; melhor = q; tipo = 'lancamento'; } }
  }
  const { nota: nLeva0, ang } = rumoLivre(m, p, aqui); let nLeva = nLeva0;
  nLeva += 0.2 - aperto * 0.3;
  if (nChute > nPasse && nChute > nLeva && aqui > 0.035) { p.pedido = { acao: 'chute', forca: limitar(0.4 + distancia(p, { x: gx, z: 0 }) * 0.012 + r() * 0.15, 0, 0.88), mx: s, mz: r() < 0.5 ? 1 : -1, vale: 0.6 }; return; }
  if (melhor && nPasse > nLeva) { p.pedido = { acao: tipo, forca: 0.5, mx: melhor.x - p.x, mz: melhor.z - p.z, vale: 0.6, alvo: melhor.id }; return; }
  if (p.x * s < -30 && aperto > 0.75 && nPasse < 0.12) { p.pedido = { acao: 'lancamento', forca: 0.95, mx: s, mz: Math.sign(p.z) * 0.5, vale: 0.6 }; return; }
  const livre = espaco(m, p.time, p.x + Math.sin(ang) * 7, p.z + Math.cos(ang) * 7); p.cmd = { mx: Math.sin(ang), mz: Math.cos(ang), corre: livre > 4.5 && p.energia > 0.25, encara: false };
  if (aperto > 0.75 && r() < 0.12 && p.dribla <= 0) p.pedido = { acao: 'drible', forca: 0, mx: Math.sin(ang), mz: Math.cos(ang), vale: 0.3 };
}
