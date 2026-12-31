/** Bola parada: quem cobra, onde cada um fica, a mira e a batida. */
import { BOLA, lancar } from './bola.ts';
import { CAMPO, DT, giroCurto, GOL, limitar, outro, type Time } from './campo.ts';
import { ativos, calcularPasse } from './chutes.ts';
import { distancia, gesticular } from './corpo.ts';
import { aoMundo, criarGesto, MOLDES, peNoContato, PERNA, viagemAteContato, type Gesto, type NomeGesto } from './gestos.ts';
import { CORRIDA_FALTA, correrParaBola, criarMira, daBarreira, direta, moverMira, trocarEfeito } from './mira.ts';
import { avisar, tocou } from './posse.ts';
import { alvoFormacao } from '../ia/formacao.ts';
import type { Acao, Atleta, Parada, Partida } from './tipos.ts';

const por = (p: Atleta, x: number, z: number, olha: { x: number; z: number }): void => { p.x = x; p.z = z; p.vx = p.vz = 0; p.rumo = Math.atan2(olha.x - x, olha.z - z); p.gesto = null; p.pedido = null; p.livre = 0; p.toque = 0; p.dribla = 0; p.cmd = { mx: 0, mz: 0, corre: false, encara: true }; };

function escolherCobrador(m: Partida, q: Parada): Atleta {
  const l = ativos(m, q.time), linha = l.filter((p) => !p.goleiro);
  if (m.disputa) { const l = [...linha].sort((a, b) => b.at.chute - a.at.chute); return l[m.disputa.feitos[q.time].length % l.length]!; }
  if (q.tipo === 'tiroMeta') return l.find((p) => p.goleiro) ?? linha[0]!;
  if (q.tipo === 'saida') return linha.find((p) => p.papel === 9) ?? linha[0]!;
  const perto = [...linha].sort((a, b) => distancia(a, q) - distancia(b, q));
  if (q.tipo === 'penalti' || (q.tipo === 'falta' && Math.hypot(m.sentido[q.time] * CAMPO.meioX - q.x, q.z) < 30)) return [...linha].sort((a, b) => b.at.chute - a.at.chute)[0]!;
  if (q.tipo === 'escanteio') return perto.filter((p) => p.papel >= 5)[0] ?? perto[0]!;
  return perto[0]!;
}

/** Corta para a cobrança: todo mundo no lugar. */
export function preparar(m: Partida): void {
  const q = m.parada!, b = m.bola, s = m.sentido[q.time], cob = escolherCobrador(m, q); q.cobrador = cob.id; q.t = 0;
  Object.assign(b, { x: q.x, z: q.z, y: BOLA.r, vx: 0, vy: 0, vz: 0, giro: 0 }); m.dono = null; m.naMao = null; m.ultimo = null; m.receptor = -1; m.impedidos = []; m.fase = 'cobranca'; m.faseT = 0; m.arbitro.gesto = null;
  for (const p of m.atletas) if (!p.expulso) { const a = alvoFormacao(m, p, q.time); por(p, a.x, a.z, b); if (p.goleiro) por(p, -m.sentido[p.time] * (CAMPO.meioX - (q.tipo === 'penalti' ? 0.05 : 1.2)), 0, { x: 0, z: 0 }); }
  m.barreira = []; m.palpite = null; Object.assign(q, { mira: null, corrida: null, bate: null, toque: null }); if (direta(m, q) && m.humano.time === q.time) q.mira = criarMira(m, q);
  if (q.tipo === 'saida') paraSaida(m, q); else if (q.tipo === 'escanteio') paraEscanteio(m, q, s); else if (q.tipo === 'penalti') paraPenalti(m, q, s); else if (q.tipo === 'falta') paraFalta(m, q, s, cob);
  const alvo = q.tipo === 'escanteio' ? { x: s * (CAMPO.meioX - 9), z: 0 } : q.tipo === 'lateral' ? { x: q.x + s * 9, z: q.z * 0.6 } : q.tipo === 'saida' ? { x: -s * 9, z: 5 } : { x: s * CAMPO.meioX, z: 0 };
  por(cob, q.x, q.z, alvo); atrasDaBola(m, cob);
  // Adversários respeitam a distância; ninguém fica fora do campo.
  for (const p of m.atletas) { if (p === cob || p.expulso) continue; const min = p.time === q.time ? (q.tipo === 'saida' ? 0 : 4) : q.tipo === 'lateral' ? 3 : CAMPO.circulo, d = distancia(p, q); if (d < min && !p.goleiro) { const k = min / (d || 1), dx = d ? (p.x - q.x) * k : -s * min, dz = d ? (p.z - q.z) * k : 0; p.x = q.x + dx; p.z = q.z + dz; if (Math.abs(p.z) > CAMPO.meioZ - 0.5) p.z = q.z - dz; } p.x = limitar(p.x, -CAMPO.meioX, CAMPO.meioX); p.z = limitar(p.z, -CAMPO.meioZ + 0.5, CAMPO.meioZ - 0.5); }
  if (m.disputa) paraDisputa(m, q, s);
  avisar(m, 'corte', q.time, cob.id); if (m.humano.time === q.time) m.humano.sel = cob.id;
}
function paraSaida(m: Partida, q: Parada): void {
  for (const p of m.atletas) { if (p.expulso) continue; const s = m.sentido[p.time]; p.x = -s * Math.max(1, Math.abs(p.x * s > -1 ? -s * (4 + (p.papel % 3) * 3) : p.x)); }
  const par = ativos(m, q.time).find((p) => p.papel === 7) ?? ativos(m, q.time)[2]!; por(par, -m.sentido[q.time] * 8, 5, q);
}
function paraEscanteio(m: Partida, q: Parada, s: number): void {
  const lugares = [[5.5, 0.25], [8, -0.35], [9.5, 0.7], [11.5, -0.05], [6.5, -0.8]], l = Math.sign(q.z), sobe = ativos(m, q.time).filter((p) => [2, 3, 6, 8, 9, 10].includes(p.papel) && p.id !== q.cobrador), marca = ativos(m, outro(q.time)).filter((p) => !p.goleiro && p.papel !== 9);
  lugares.forEach(([dx, fz], i) => { const x = s * (CAMPO.meioX - dx!), z = l * fz! * 8, a = sobe[i]; if (a) por(a, x, z, q); const d = marca[i]; if (d) por(d, x + s * 0.9, z + l * 0.5, q); });
  const poste = marca[5]; if (poste) por(poste, s * (CAMPO.meioX - 0.6), l * (GOL.meia - 0.4), q); const curto = marca[6]; if (curto) por(curto, s * (CAMPO.meioX - 8), l * (CAMPO.meioZ - 12), q);
}
function paraPenalti(m: Partida, q: Parada, s: number): void {
  let i = 0; for (const p of m.atletas) if (!p.expulso && !p.goleiro && p.id !== q.cobrador) { const a = (i++ - 9) / 18; por(p, s * (CAMPO.meioX - CAMPO.areaX - 1.5 - Math.cos(a * 4) * 2.2), a * 30, q); }
}
/** Na disputa, quem não participa espera no meio do campo e o outro goleiro fica ao lado da área. */
function paraDisputa(m: Partida, q: Parada, s: number): void {
  const i = [0, 0]; for (const p of m.atletas) { if (p.expulso || p.id === q.cobrador) continue; if (!p.goleiro) por(p, s * (2 + (i[p.time]! % 2) * 1.4), (p.time ? 1 : -1) * (2 + Math.floor(i[p.time]!++ / 2) * 1.5), q); else if (p.time === q.time) por(p, s * (CAMPO.meioX - 5), 24, q); }
}
function paraFalta(m: Partida, q: Parada, s: number, cob: Atleta): void {
  const gx = s * CAMPO.meioX, d = Math.hypot(gx - q.x, q.z); if (d > 34) return;
  // Barreira no lado perto do gol, a 9,15 m.
  const ux = (gx - q.x) / d, uz = (Math.sign(q.z || 1) * 1.6 - q.z) / d, l = Math.hypot(ux, uz), n = d < 24 ? 4 : 3, barra = daBarreira(m, q, n); m.barreira = barra.map((p) => p.id); const gk = ativos(m, outro(q.time)).find((p) => p.goleiro); if (gk) gk.z = -Math.sign(q.z || 1) * 0.9;
  barra.forEach((p, i) => { const k = (i - (n - 1) / 2) * 0.62; por(p, q.x + (ux / l) * 9.3 - (uz / l) * k, q.z + (uz / l) * 9.3 + (ux / l) * k, q); });
  for (const p of m.atletas) if (p !== cob && !p.goleiro && !p.expulso && !barra.includes(p) && p.time === outro(q.time) && distancia(p, q) < 9.5) p.x -= s * -4;
}

const LATERAL: NomeGesto = 'lateral';
/** Coloca o cobrador de modo que o pé chegue na bola exatamente no contato. */
function atrasDaBola(m: Partida, p: Atleta): void {
  const q = m.parada!; if (q.tipo === 'lateral') { const s = Math.sign(q.z); p.x = q.x; p.z = q.z + s * 0.75; segurarLateral(m, p); return; }
  if (direta(m, q)) { const l = lugarDeEspera(m, q); p.x = l.x; p.z = l.z; p.rumo = l.rumo; return; }
  const nome: NomeGesto = q.tipo === 'penalti' ? 'penalti' : 'chute', pe = peNoContato(nome, false), v = viagemAteContato(nome, false), w = aoMundo(p.rumo, pe.x, pe.z + (q.tipo === 'penalti' ? v.z : 0.9)); p.x = q.x - w.x; p.z = q.z - w.z;
}
/** Rumo da bola ao meio do gol, e quanto o corpo de quem bate com o pé direito vem da esquerda. */
const aoGol = (m: Partida, q: Parada): number => Math.atan2(m.sentido[q.time] * CAMPO.meioX - q.x, -q.z), VEM = { penalti: 0.6, falta: 0.95 }, CHUTA = 0.24;
/** Na falta e no pênalti o cobrador espera atrás da bola e à esquerda, sem tapar o gol. */
function lugarDeEspera(m: Partida, q: Parada): { x: number; z: number; rumo: number } {
  const penalti = q.tipo === 'penalti', rumo = aoGol(m, q) - (penalti ? VEM.penalti : VEM.falta), pe = peNoContato(penalti ? 'penalti' : 'chute', false), w = penalti ? aoMundo(rumo, pe.x - 0.5, pe.z + viagemAteContato('penalti', false).z) : aoMundo(rumo, 0, 2.9); return { x: q.x - w.x, z: q.z - w.z, rumo };
}
function segurarLateral(m: Partida, p: Atleta): void { const w = aoMundo(p.rumo, 0, 0.12); Object.assign(m.bola, { x: p.x + w.x, y: 2.1 * PERNA + 0.12, z: p.z + w.z, vx: 0, vy: 0, vz: 0 }); m.naMao = p; }

/** A mira de cada cobrança tem um leque: ninguém bate tiro de meta contra o próprio gol nem escanteio para a torcida. */
function noLeque(m: Partida, q: Parada, quer: number): number {
  const s = m.sentido[q.time], base = q.tipo === 'lateral' ? Math.atan2(0, -q.z) : q.tipo === 'tiroMeta' ? Math.atan2(s, 0) : q.tipo === 'escanteio' ? Math.atan2(-s * 0.35, -Math.sign(q.z)) : null;
  if (base === null) return quer;
  // Direção para trás não é mira: quase sempre é a tecla que ficou apertada de quando se defendia.
  const giro = giroCurto(base, quer); return Math.abs(giro) > 2.1 ? base : base + limitar(giro, -1.25, 1.25);
}

/** Enquanto a bola está parada: mira, espera e bate. */
export function passoCobranca(m: Partida): void {
  const q = m.parada!, p = m.atletas[q.cobrador]!, meu = m.humano.time === p.time, s = m.sentido[p.time]; q.t += DT; if (q.bate !== null) q.bate -= DT;
  if (p.gesto) {
    const g = p.gesto; if (g.nome === LATERAL) { segurarLateral(m, p); if (g.t >= g.chave && !g.feito) arremessar(m, p); return; }
    return;   // Os chutes saem em posse.ts, no contato.
  }
  if (meu) {
    const c = p.cmd; if (Math.hypot(c.mx, c.mz) > 0.3) { const quer = noLeque(m, q, Math.atan2(c.mx, c.mz)); if (q.mira) moverMira(m, q, c.mx, c.mz); else { p.rumo += limitar(giroCurto(p.rumo, quer), -3.2 * DT, 3.2 * DT); atrasDaBola(m, p); } }
  } else if (!p.pedido && q.t > (q.tipo === 'penalti' ? 1.6 : 1.0)) p.pedido = pedidoDaIA(m, p, q);
  if (q.corrida) { if (correrParaBola(q, p)) { q.corrida = null; baterParado(m, p, q); } return; }
  p.vx = p.vz = 0; if (q.tipo === 'lateral') segurarLateral(m, p);
  const d = p.pedido; if (d?.acao === 'drible' && q.mira) { if (q.tipo === 'falta') trocarEfeito(q.mira); p.pedido = null; return; }
  if (!d || q.t < 0.35 || !['passe', 'lancamento', 'enfiada', 'chute'].includes(d.acao)) return;
  if (Math.hypot(d.mx, d.mz) > 0.3) { const a = noLeque(m, q, Math.atan2(d.mx, d.mz)); d.mx = Math.sin(a); d.mz = Math.cos(a); }
  if (q.tipo === 'lateral') { if (Math.hypot(d.mx, d.mz) > 0.3) p.rumo = Math.atan2(d.mx, d.mz); gesticular(p, LATERAL); return; }
  if (q.indireta && d.acao === 'chute') d.acao = 'passe'; if (q.tipo === 'escanteio' && d.acao === 'chute') d.acao = 'lancamento';
  if (direta(m, q)) {
    if (q.tipo === 'penalti') { d.acao = 'chute'; p.rumo = aoGol(m, q) - CHUTA; const g = baterParado(m, p, q); q.bate = g.chave; return; }
    const fim = d.acao === 'chute' ? aoGol(m, q) - CHUTA : Math.hypot(d.mx, d.mz) > 0.3 ? Math.atan2(d.mx, d.mz) : aoGol(m, q), pe = peNoContato(gestoDoPedido(q, d.acao), false), w = aoMundo(fim, pe.x, pe.z + 0.95);
    q.corrida = { t: 0, de: { x: p.x, z: p.z }, para: { x: q.x - w.x, z: q.z - w.z }, rumo: [p.rumo, p.rumo + giroCurto(p.rumo, fim)] }; q.bate = CORRIDA_FALTA + tempoAteOPe(gestoDoPedido(q, d.acao), 0.95); return;
  }
  if (d.acao === 'chute') p.rumo = Math.atan2(s * CAMPO.meioX - q.x, -q.z); else if (Math.hypot(d.mx, d.mz) > 0.3) p.rumo = Math.atan2(d.mx, d.mz);
  baterParado(m, p, q);
}
const gestoDoPedido = (q: Parada, acao: Acao): NomeGesto => q.tipo === 'penalti' ? 'penalti' : acao === 'passe' || acao === 'enfiada' ? 'passe' : 'chute';
const tempoAteOPe = (nome: NomeGesto, d: number): number => Math.max(criarGesto(nome).chave, d / 4.2);
function baterParado(m: Partida, p: Atleta, q: Parada): Gesto {
  const nome = gestoDoPedido(q, p.pedido!.acao), g = gesticular(p, nome), pe = peNoContato(nome, false), w = aoMundo(p.rumo, pe.x, pe.z); g.vai = { x: q.x - w.x, z: q.z - w.z }; g.alvo = { x: q.x, y: BOLA.r, z: q.z }; g.chave = tempoAteOPe(nome, distancia(p, g.vai)); return g;
}
function pedidoDaIA(m: Partida, p: Atleta, q: Parada): NonNullable<Atleta['pedido']> {
  const s = m.sentido[p.time], r = m.sorte, d = Math.hypot(s * CAMPO.meioX - q.x, q.z);
  if (q.tipo === 'penalti') return { acao: 'chute', forca: 0.25 + r() * 0.5, mx: s, mz: r() < 0.5 ? 1 : -1, vale: 9 };
  if (q.tipo === 'falta' && !q.indireta && d < 29 && Math.abs(q.z) < 17) return { acao: 'chute', forca: 0.6 + r() * 0.25, mx: s, mz: r() < 0.5 ? 1 : -1, vale: 9 };
  if (q.tipo === 'escanteio' || (q.tipo === 'falta' && d < 40)) { const l = ativos(m, p.time).filter((a) => a !== p && a.x * s > 34); const a = l[Math.floor(r() * l.length)]; if (a) return { acao: 'lancamento', forca: 0.7, mx: a.x - p.x, mz: a.z - p.z, vale: 9, alvo: a.id }; }
  let bom: Atleta | null = null, nota = -9; for (const a of ativos(m, p.time)) { const l = distancia(a, p); if (a === p || a.goleiro || l < 4) continue; let perto = 9; for (const o of m.atletas) if (o.time !== p.time && !o.expulso) perto = Math.min(perto, distancia(o, a)); const n = perto * 0.5 - Math.abs(l - 16) * 0.05 + a.x * s * 0.01 + r() * 0.8; if (l < (q.tipo === 'lateral' ? 20 : 34) && n > nota) { nota = n; bom = a; } }
  if (!bom || (q.tipo === 'tiroMeta' && r() < 0.4)) return { acao: 'lancamento', forca: 0.9, mx: s, mz: (r() - 0.5) * 1.2, vale: 9 };
  return { acao: 'passe', forca: 0.4, mx: bom.x - p.x, mz: bom.z - p.z, vale: 9, alvo: bom.id };
}

/** Solta a bola das mãos: lateral ou reposição do goleiro. */
export function arremessar(m: Partida, p: Atleta): void {
  const g = p.gesto!, q = p.pedido ?? { acao: 'passe' as const, forca: 0.4, mx: 0, mz: 0, vale: 1 }, b = m.bola, lateral = g.nome === 'lateral'; g.feito = true; p.pedido = null; if (m.fase === 'jogo' && !tocou(m, p)) return;
  if (lateral) b.z = Math.sign(b.z) * (CAMPO.meioZ - 0.05);
  if (!lateral) { const w = aoMundo(p.rumo, -0.3, 0.3); Object.assign(b, { x: p.x + w.x, y: 1.75, z: p.z + w.z }); }
  const r = calcularPasse(m, p, { ...q, acao: 'passe' }, false), v = Math.hypot(r.saida.vx, r.saida.vz) || 1, a = r.receptor >= 0 ? m.atletas[r.receptor]! : null, d = limitar(a ? distancia(a, b) * 0.85 : 10 + q.forca * 10, 3, lateral ? 17 + p.at.forca * 8 : 32);
  const s = lancar(b, b.x + (r.saida.vx / v) * d, b.z + (r.saida.vz / v) * d, lateral ? 0.32 : 0.22); Object.assign(b, { vx: s.vx, vy: s.vy, vz: s.vz, giro: 0 });
  p.livre = 0.6; m.naMao = null; m.dono = null; m.ultimo = p; m.receptor = r.receptor; m.impedidos = []; m.prevT = 0; m.ultimoPasse = null; avisar(m, 'passe', p.time, p.id, 0.2);
  if (m.fase === 'cobranca') { m.fase = 'jogo'; m.faseT = 0; m.parada = null; }
}
/** Bola nas mãos do goleiro: acompanha o corpo e desce ao pé no chute. */
export function levarNaMao(m: Partida): void {
  const p = m.naMao; if (!p || m.fase !== 'jogo') return; const g = p.gesto, b = m.bola;
  if (g?.nome === 'arremessa' && !g.feito && g.t >= g.chave) { arremessar(m, p); return; }
  const chuta = g && MOLDES[g.nome].tipo === 'bola', u = chuta ? limitar(g.t / g.chave, 0, 1) : 0, pe = chuta ? peNoContato(g.nome, false) : { x: 0, z: 0.4 }, w = aoMundo(p.rumo, pe.x * u, 0.36 + (pe.z - 0.36) * u); Object.assign(b, { x: p.x + w.x, z: p.z + w.z, y: 1.05 - 0.7 * u, vx: p.vx, vy: 0, vz: p.vz, giro: 0 });
}
