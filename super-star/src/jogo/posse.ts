/** Quem toca na bola: condução em toques, domínio, interceptação e batida. Hot path: mutates in place for per-frame speed. */
import { BOLA, PREVE, rapidez, rolarEm } from './bola.ts';
import { DT, giroCurto, limitar, sino } from './campo.ts';
import { calcularChute, calcularPasse, chance, type Batida } from './chutes.ts';
import { distancia, frenteDe, futuro, gesticular, maxima } from './corpo.ts';
import { aoMundo, MOLDES, peNoContato, type NomeGesto } from './gestos.ts';
import { calcularCobranca, palpite, saltarBarreira } from './mira.ts';
import { impedidosAgora, marcarImpedimento } from './regras.ts';
import type { Atleta, NomeEvento, Partida } from './tipos.ts';

export function avisar(m: Partida, nome: NomeEvento, time: 0 | 1, quem = -1, forca = 0): void { m.eventos.push({ nome, time, quem, forca, t: m.tempo }); }
export const soltar = (m: Partida): void => { m.dono = null; m.naMao = null; };

/** Registra o toque. Devolve falso se o atleta estava impedido e o jogo parou. */
export function tocou(m: Partida, p: Atleta): boolean {
  if (m.fase === 'jogo' && m.impedidos.includes(p.id)) { marcarImpedimento(m, p); return false; }
  const u = m.ultimoPasse;
  if (u && p.id !== u.de) { if (p.time === u.time) m.numeros[u.time].certos++; m.ultimoPasse = null; }
  if (!m.impedidos.length || m.ultimo !== p) m.impedidos = [];
  m.ultimo = p; return true;
}

function dominar(m: Partida, p: Atleta): void {
  const b = m.bola, v = Math.hypot(b.vx - p.vx, b.vz - p.vz); if (!tocou(m, p)) return;
  if (m.dono !== p) { avisar(m, 'toque', p.time, p.id, v / 20); m.dono = p; p.pensa = Math.max(p.pensa, 0.2 + m.dif[p.time].pensa * 1.4 * (0.6 + m.sorte() * 0.8)); p.toque = 0; p.desdeToque = 1; m.receptor = -1; m.tiro = null; }
  // Bola rápida escapa um pouco do pé de quem domina pior.
  const erro = limitar((v - 6) / 18, 0, 1) * (0.9 - 0.7 * p.at.passe); tocarConduzindo(m, p, erro);
}

/** Um toque de condução: a bola rola até onde o pé estará no próximo passo. */
function tocarConduzindo(m: Partida, p: Atleta, erro = 0): void {
  const b = m.bola, c = p.cmd, vai = Math.hypot(c.mx, c.mz), v = Math.hypot(p.vx, p.vz), corre = c.corre && vai > 0.3;
  p.desdeToque = 0; m.ultimo = p; b.vy = Math.min(0, b.vy); b.giro = 0;
  if (vai < 0.15 && v < 0.8) {
    const f = frenteDe(p), x = p.x + f.x * 0.46, z = p.z + f.z * 0.46, d = Math.hypot(x - b.x, z - b.z);
    p.toque = 0.3; if (d < 0.06) { b.vx = b.vz = 0; return; } const k = rolarEm(d, 0.28) / d; b.vx = (x - b.x) * k; b.vz = (z - b.z) * k; return;
  }
  const t = corre ? 0.52 : v < 3 ? 0.34 : 0.42, alvo = futuro(p, t, maxima(p, corre, true)), l = vai || 1, dx = vai > 0.15 ? c.mx / l : p.vx / (v || 1), dz = vai > 0.15 ? c.mz / l : p.vz / (v || 1), frente = corre ? 0.7 : 0.58;
  p.rumoToque = Math.atan2(dx, dz); p.toque = t;
  const x = alvo.x + dx * frente + sino(m.sorte) * erro, z = alvo.z + dz * frente + sino(m.sorte) * erro, d = Math.hypot(x - b.x, z - b.z) || 1e-3, k = Math.min(13, rolarEm(d, t)) / d;
  b.vx = (x - b.x) * k; b.vz = (z - b.z) * k;
}

function conduzir(m: Partida, p: Atleta): void {
  const b = m.bola, d = distancia(p, b), c = p.cmd;
  if (d > 2.3 || b.y > 1.9) { m.dono = null; return; }
  if (b.y > 0.5) { const k = 1 - 6 * DT; b.vx += (p.vx - b.vx) * (1 - k); b.vz += (p.vz - b.vz) * (1 - k); return; }
  const muda = Math.hypot(c.mx, c.mz) > 0.3 && Math.abs(giroCurto(p.rumoToque, Math.atan2(c.mx, c.mz))) > 0.4;
  const f = frenteDe(p), para = Math.hypot(c.mx, c.mz) < 0.15 && p.desdeToque > 0.15 && Math.hypot(p.x + f.x * 0.46 - b.x, p.z + f.z * 0.46 - b.z) > 0.12;
  if (d < 1.05 && (p.toque <= 0 || (muda && p.desdeToque > 0.13) || (para && p.toque > 0.31))) tocarConduzindo(m, p);
  else if (d >= 1.05 && p.toque <= 0) { const k = 1 / d; c.mx = (b.x - p.x) * k; c.mz = (b.z - p.z) * k; }
}

/** Chuta, passa ou cabeceia no instante do contato. */
function bater(m: Partida, p: Atleta): void {
  const g = p.gesto!, q = p.pedido, b = m.bola; g.feito = true; p.pedido = null;
  if (!q) return;
  const alcance = g.nome === 'cabeceio' ? 1.0 : 1.15, perto = distancia(p, b) < alcance + (m.fase === 'cobranca' ? 1 : 0) && (g.nome === 'cabeceio' ? b.y > 1 && b.y < 2.75 : b.y < 1.3);
  if (!perto) return;
  if (!tocou(m, p)) return;
  if (g.nome === 'cabeceio') { q.forca = Math.min(q.forca, 0.75); }
  const chute = q.acao === 'chute', par = m.fase === 'cobranca' ? m.parada : null, r: Batida = !chute ? calcularPasse(m, p, q) : par?.mira ? calcularCobranca(m, p, q, par) : calcularChute(m, p, q), s = r.saida;
  if (g.nome === 'cabeceio') { const v = Math.hypot(s.vx, s.vy, s.vz), k = Math.min(1, (chute ? 17 : 13) / v); s.vx *= k; s.vz *= k; s.vy = chute ? Math.min(s.vy * k, 1.5) : Math.max(1, s.vy * k); }
  b.vx = s.vx; b.vy = s.vy; b.vz = s.vz; b.giro = s.giro; p.livre = 0.42; m.dono = null; m.naMao = null; m.prevT = 0;
  const lateral = m.parada?.tipo === 'lateral' && m.fase === 'cobranca', semImpedimento = m.fase === 'cobranca' && ['lateral', 'escanteio', 'tiroMeta'].includes(m.parada?.tipo ?? '');
  m.impedidos = semImpedimento || lateral ? [] : impedidosAgora(m, p); m.receptor = r.receptor;
  if (chute) { m.tiro = { t: 0, time: p.time, quem: p.id }; m.numeros[p.time].chutes++; m.ultimoPasse = null; } else { m.numeros[p.time].passes++; m.ultimoPasse = { de: p.id, time: p.time, t: m.tempo }; }
  avisar(m, chute ? 'chute' : 'passe', p.time, p.id, Math.hypot(s.vx, s.vy, s.vz) / 32);
  if (par) { if (chute) saltarBarreira(m); else m.barreira = []; m.palpite = chute && par.tipo === 'penalti' ? palpite(m, p.time, b.z + s.vz * 0.4) : null; m.fase = 'jogo'; m.faseT = 0; m.parada = null; }
}

const gestoDe = (m: Partida, p: Atleta): NomeGesto => {
  const q = p.pedido!, v = Math.hypot(p.vx, p.vz);
  if (q.acao === 'passe' || q.acao === 'enfiada') return 'passe';
  if (q.acao === 'lancamento') return 'lancamento';
  if (m.parada?.tipo === 'penalti') return 'penalti';
  return q.forca < 0.42 ? 'colocado' : v > 4.2 ? 'chuteCorrendo' : 'chute';
};

/** Começa a batida assim que a bola estiver, ou for estar, ao alcance do pé. */
export function tentarBater(m: Partida, p: Atleta): void {
  const q = p.pedido!, b = m.bola; if (p.gesto && MOLDES[p.gesto.nome].tipo !== 'drible') return;
  const nome = gestoDe(m, p), meu = m.dono === p, d = distancia(p, b);
  if (meu && b.y < 0.6 && d < 1.35) {
    // Vira para o lado da batida, com limite, e escolhe o pé que está do lado da bola.
    const alvo = q.acao === 'chute' ? Math.atan2(m.sentido[p.time] * 52.5 - p.x, -p.z * 0.8) : Math.hypot(q.mx, q.mz) > 0.25 ? Math.atan2(q.mx, q.mz) : p.rumo; p.rumo += limitar(giroCurto(p.rumo, alvo), -1.5, 1.5);
    const f = frenteDe(p), lado = (b.x - p.x) * f.z - (b.z - p.z) * f.x, g = gesticular(p, nome, lado > 0.06), pe = peNoContato(nome, g.espelha), w = aoMundo(p.rumo, pe.x, pe.z);
    const fx = p.x + p.vx * g.chave * 0.8, fz = p.z + p.vz * g.chave * 0.8, cx = fx + w.x, cz = fz + w.z; g.vai = { x: fx, z: fz }; g.alvo = { x: cx, y: BOLA.r, z: cz };
    b.vx = (cx - b.x) / g.chave; b.vz = (cz - b.z) / g.chave; b.vy = 0; b.giro = 0; return;
  }
  if (meu || p.livre > 0) return;
  // De primeira: a bola vem e o corpo chega ao ponto de contato junto com ela.
  const alto = tentarNoAr(m, p, nome); if (alto) return;
}

function tentarNoAr(m: Partida, p: Atleta, rasteiro: NomeGesto): boolean {
  for (const nome of ['cabeceio', rasteiro] as const) {
    const teste = MOLDES[nome], chave = (nome === 'cabeceio' ? 0.3 / teste.ritmo : 0.2), i = Math.min(PREVE.n - 1, Math.round(chave / PREVE.dt)) * 3, x = m.prev[i]!, y = m.prev[i + 1]!, z = m.prev[i + 2]!;
    const cabeca = nome === 'cabeceio'; if (cabeca ? y < 1.35 || y > 2.6 : y > 0.75) continue;
    const q = p.pedido!, alvo = q.acao === 'chute' ? Math.atan2(m.sentido[p.time] * 52.5 - x, -z) : Math.hypot(q.mx, q.mz) > 0.25 ? Math.atan2(q.mx, q.mz) : p.rumo, pe = cabeca ? { x: 0, z: 0.22 } : peNoContato(nome, false), w = aoMundo(alvo, pe.x, pe.z), rx = x - w.x, rz = z - w.z;
    if (Math.hypot(rx - p.x - p.vx * chave, rz - p.z - p.vz * chave) > 0.75) continue;
    p.rumo += limitar(giroCurto(p.rumo, alvo), -1.7, 1.7); const g = gesticular(p, nome); g.chave = Math.max(g.chave, chave); g.vai = { x: rx, z: rz }; g.alvo = { x, y, z }; g.sobe = cabeca ? Math.max(0, y - 1.72) : 0; return true;
  }
  return false;
}

/** Bola solta ou mal protegida: quem alcança primeiro fica com ela. */
function disputar(m: Partida): void {
  const b = m.bola, dono = m.dono; let melhor: Atleta | null = null, dm = 9; const dd = dono ? distancia(dono, b) : 9;
  // Bola rápida de um adversário só para em quem está mesmo no caminho dela.
  const rapida = (p: Atleta): boolean => !!m.ultimo && m.ultimo.time !== p.time && Math.hypot(b.vx - p.vx, b.vz - p.vz) > 11;
  for (const p of m.atletas) {
    if (p.expulso || p.livre > 0 || p === dono || (dono && p.time === dono.time) || (p.gesto && MOLDES[p.gesto.nome].tipo !== 'drible')) continue;
    if (m.ultimo && !dono && p.time === m.ultimo.time && m.receptor >= 0 && p.id !== m.receptor && distancia(m.atletas[m.receptor]!, b) < 5) continue;
    const alcance = dono ? (dono.dribla > 0 || m.sorte() > 0.07 ? 0 : 0.42) : b.y < 0.6 ? (rapida(p) ? 0.5 : 0.78) : b.y < 1.45 ? (rapida(p) ? 0.42 : 0.6) : 0, d = distancia(p, b); if (d < alcance && d < dm && (!dono || dd > d + 0.3)) { dm = d; melhor = p; }
  }
  if (!melhor) return;
  const v = rapidez(b), rel = Math.hypot(b.vx - melhor.vx, b.vz - melhor.vz), inimigo = m.ultimo && m.ultimo.time !== melhor.time;
  if (inimigo && rel > 14 && !dono) {
    // Rápida demais para dominar: bate no corpo e desvia.
    if (!tocou(m, melhor)) return; const a = sino(m.sorte) * 1.1, k = 0.28 + m.sorte() * 0.2, c = Math.cos(a), n = Math.sin(a), vx = -b.vx, vz = -b.vz; b.vx = (vx * c - vz * n) * k; b.vz = (vz * c + vx * n) * k; b.vy = m.sorte() * 3.5; b.giro = 0;
    melhor.livre = 0.3; m.receptor = -1; m.tiro = null; m.prevT = 0; avisar(m, 'toque', melhor.time, melhor.id, v / 25); return;
  }
  if (b.y > 0.6) { b.vx = melhor.vx * 0.9 + sino(m.sorte) * 0.6; b.vz = melhor.vz * 0.9 + sino(m.sorte) * 0.6; b.vy = Math.min(b.vy, 0) * 0.2; }
  if (dono) { avisar(m, 'desarme', melhor.time, melhor.id); dono.livre = 0.5; }
  dominar(m, melhor);
}

/** Decide por quem joga sozinho se a bola alta merece uma cabeçada. */
function cabecear(m: Partida): void {
  const b = m.bola; if (b.y < 1.2 || b.vy > 2 || m.dono) return;
  for (const p of m.atletas) {
    if (p.expulso || p.goleiro || p.gesto || p.pedido || p.livre > 0 || distancia(p, b) > 5) continue;
    const s = m.sentido[p.time], eu = m.humano.time === p.time && m.humano.sel === p.id; if (eu) continue;
    if (chance(m, p.time, p.x, p.z) > 0.12) p.pedido = { acao: 'chute', forca: 0.4 + m.sorte() * 0.3, mx: s, mz: Math.sign(m.sorte() - 0.5), vale: 0.25 };
    else if (p.x * s < -15) p.pedido = { acao: 'lancamento', forca: 0.7, mx: s, mz: Math.sign(p.z) * 0.6, vale: 0.25 };
    else if (m.sorte() < 0.04) p.pedido = { acao: 'passe', forca: 0.3, mx: s, mz: m.sorte() - 0.5, vale: 0.25 };
  }
}

const DE_BOLA = ['passe', 'lancamento', 'enfiada', 'chute'];
/** Um passo de tudo que envolve o pé e a bola. */
export function passoPosse(m: Partida): void {
  const b = m.bola; if (m.fase === 'jogo') cabecear(m);
  for (const p of m.atletas) {
    const g = p.gesto, q = p.pedido;
    if (g && MOLDES[g.nome].tipo === 'bola' && !g.feito) {
      if (m.dono === p && g.alvo) { const r = Math.max(DT, g.chave - g.t); b.vx = (g.alvo.x - b.x) / r; b.vz = (g.alvo.z - b.z) / r; }
      if (g.t >= g.chave) bater(m, p); continue;
    }
    if (!q || m.fase !== 'jogo' || !DE_BOLA.includes(q.acao) || m.naMao === p) continue;
    q.vale -= DT; if (q.vale <= 0) p.pedido = null; else tentarBater(m, p);
  }
  if (m.fase !== 'jogo' || m.naMao) return;
  if (m.dono && (!m.dono.gesto || MOLDES[m.dono.gesto.nome].tipo === 'drible')) conduzir(m, m.dono);
  else if (m.dono && MOLDES[m.dono.gesto!.nome].tipo !== 'bola') m.dono = null;
  disputar(m);
}
