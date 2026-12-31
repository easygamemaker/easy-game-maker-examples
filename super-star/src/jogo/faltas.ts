/** Bote, carrinho, simulação, falta, vantagem e cartão. */
import { aoSegmento, DT, limitar, outro } from './campo.ts';
import { distancia, frenteDe, gesticular } from './corpo.ts';
import { MOLDES } from './gestos.ts';
import { avisar, tocou } from './posse.ts';
import { linhaImpedimento, paradaDaFalta, parar } from './regras.ts';
import type { Atleta, Partida } from './tipos.ts';

const caindo = (p: Atleta): boolean => !!p.gesto && MOLDES[p.gesto.nome].tipo === 'queda';

export function comecarMarcacao(m: Partida, p: Atleta): void {
  const q = p.pedido; if (!q || p.gesto || p.livre > 0 || m.fase !== 'jogo') return;
  if (q.acao === 'simula') { p.pedido = null; simular(m, p); return; }
  if (q.acao === 'drible') { p.pedido = null; if (m.dono === p) { const l = Math.hypot(q.mx, q.mz), f = frenteDe(p), lado = q.mx * f.z - q.mz * f.x; const nome = l < 0.3 ? 'pedalada' : (q.mx * f.x + q.mz * f.z) / l < -0.2 ? 'roleta' : Math.abs(lado) > 0.5 ? 'finta' : 'pedalada'; gesticular(p, nome, lado > 0); p.dribla = nome === 'roleta' ? 0.6 : 0.42; } return; }
  if (q.acao !== 'bote' && q.acao !== 'carrinho' && q.acao !== 'tesoura') return;
  p.pedido = null; if (m.dono?.time === p.time) return;
  // O corpo mira onde a bola vai estar no contato.
  const b = m.bola, t = q.acao === 'bote' ? 0.18 : 0.4, x = b.x + b.vx * t, z = b.z + b.vz * t, d = Math.hypot(x - p.x, z - p.z);
  if (d < 6) p.rumo = Math.atan2(x - p.x, z - p.z); const g = gesticular(p, q.acao); const f = frenteDe(p), alcance = q.acao === 'bote' ? 0.6 : 0.95;
  if (d < (q.acao === 'bote' ? 1.9 : 4.4)) g.vai = { x: x - f.x * alcance, z: z - f.z * alcance };
}

export function passoFaltas(m: Partida): void {
  for (const p of m.atletas) {
    const g = p.gesto; if (p.pedido) comecarMarcacao(m, p);
    if (!g || MOLDES[g.nome].tipo !== 'marca' || m.fase !== 'jogo') continue;
    if (g.nome === 'bote') { if (!g.feito && g.t >= g.chave) { g.feito = true; bote(m, p); } } else if (g.t > 0.16 && g.t < 0.85) carrinho(m, p);
  }
  if (m.vantagem) { m.vantagem.t -= DT; const v = m.vantagem, meu = m.dono?.time; if (meu !== undefined && meu !== v.parada.time) { const q = v.parada; parar(m, q.tipo, q.time, q.x, q.z); } else if (v.t <= 0) { avisar(m, 'vantagem', v.parada.time); m.vantagem = null; } }
}

function bote(m: Partida, p: Atleta): void {
  const b = m.bola, f = frenteDe(p), dono = m.dono, d = Math.hypot(p.x + f.x * 0.6 - b.x, p.z + f.z * 0.6 - b.z);
  const escapa = dono ? (dono.dribla > 0 ? 0.85 : 0.42 + 0.3 * (dono.at.passe - p.at.desarme)) : 0;
  if (!m.naMao && d < 0.85 && b.y < 0.7 && m.sorte() > escapa) {
    if (!tocou(m, p)) return; avisar(m, 'desarme', p.time, p.id); if (dono) dono.livre = 0.55; m.dono = null; m.prevT = 0;
    if (m.sorte() < 0.62) { m.dono = p; p.toque = 0.25; p.desdeToque = 0; b.vx = p.vx + f.x * 2; b.vz = p.vz + f.z * 2; } else { const a = (m.sorte() - 0.5) * 2, c = Math.cos(a), n = Math.sin(a); b.vx = (f.x * c - f.z * n) * 6; b.vz = (f.z * c + f.x * n) * 6; p.livre = 0.25; }
    return;
  }
  p.livre = 0.45;
  if (dono && dono.time !== p.time && distancia(dono, p) < 0.95 && m.sorte() < 0.3) cometer(m, p, dono, 0.15);
}

function carrinho(m: Partida, p: Atleta): void {
  const b = m.bola, f = frenteDe(p), g = p.gesto!, ax = p.x, az = p.z, bx = p.x + f.x * 1.15, bz = p.z + f.z * 1.15;
  if (!g.tocouBola && !m.naMao && b.y < 0.6 && aoSegmento(b.x, b.z, ax, az, bx, bz).d < 0.42) {
    g.tocouBola = true; if (!tocou(m, p)) return; if (m.dono) m.dono.livre = 0.5; m.dono = null; m.prevT = 0; avisar(m, 'desarme', p.time, p.id);
    const a = (m.sorte() - 0.5) * 1.2, c = Math.cos(a), n = Math.sin(a), v = 6 + m.sorte() * 4; b.vx = (f.x * c - f.z * n) * v; b.vz = (f.z * c + f.x * n) * v; b.vy = m.sorte() * 1.5;
  }
  if (g.feito) return;
  for (const q of m.atletas) {
    if (q.time === p.time || q.expulso || caindo(q) || q.goleiro || aoSegmento(q.x, q.z, ax, az, bx, bz).d > 0.42) continue;
    g.feito = true; const limpo = g.tocouBola && g.nome !== 'tesoura';
    if (limpo && m.sorte() < 0.55) return;
    derrubar(p, q); if (!limpo) cometer(m, p, q, g.nome === 'tesoura' ? 0.75 : 0.35); return;
  }
}
function derrubar(p: Atleta, q: Atleta): void { q.rumo = Math.hypot(q.vx, q.vz) > 1 ? Math.atan2(q.vx, q.vz) : q.rumo; gesticular(q, Math.hypot(q.vx, q.vz) > 3 ? 'atropelado' : 'derrubado'); q.pedido = null; q.vx += p.vx * 0.2; q.vz += p.vz * 0.2; }

/** Marca a falta, mede a gravidade e mostra o cartão. */
export function cometer(m: Partida, p: Atleta, q: Atleta, base: number): void {
  if (m.fase !== 'jogo') return;
  const f = frenteDe(p), fq = frenteDe(q), porTras = f.x * fq.x + f.z * fq.z > 0.6, s = m.sentido[q.time], ultimo = q.x * s > linhaImpedimento(m, q.time) - 1 && m.ultimo?.time === q.time && q.x * s > 18;
  const grave = base + (porTras ? 0.22 : 0) + limitar(Math.hypot(p.vx - q.vx, p.vz - q.vz) / 30, 0, 0.3) + (ultimo ? 0.35 : 0) + p.faltas * 0.06 + (m.sorte() - 0.5) * 0.24;
  p.faltas++; m.numeros[p.time].faltas++; avisar(m, 'falta', p.time, p.id, grave);
  if (grave > 1.12) mostrar(m, p, true); else if (grave > 0.7) mostrar(m, p, false);
  const parada = paradaDaFalta(m, p.time, q.x, q.z), segue = m.dono && m.dono.time === q.time && m.dono !== q && parada.tipo !== 'penalti' && grave < 0.7;
  if (segue) m.vantagem = { t: 1.6, parada }; else { if (parada.tipo === 'penalti') avisar(m, 'penalti', q.time, q.id); parar(m, parada.tipo, parada.time, parada.x, parada.z); }
}
export function mostrar(m: Partida, p: Atleta, vermelho: boolean): void {
  if (!vermelho) { p.amarelos++; avisar(m, 'amarelo', p.time, p.id); }
  if (vermelho || p.amarelos >= 2) { p.expulso = true; avisar(m, 'vermelho', p.time, p.id); if (m.dono === p) m.dono = null; }
}
/** Cai de propósito. Com marcador colado, o árbitro às vezes acredita. */
function simular(m: Partida, p: Atleta): void {
  gesticular(p, 'derrubado'); if (m.dono === p) m.dono = null; avisar(m, 'simulacao', p.time, p.id);
  let perto: Atleta | null = null; for (const q of m.atletas) if (q.time !== p.time && !q.expulso && distancia(p, q) < 1.6 && (!perto || distancia(p, q) < distancia(p, perto))) perto = q;
  const r = m.sorte();
  if (perto && r < 0.35) { const a = paradaDaFalta(m, perto.time, p.x, p.z); perto.faltas++; m.numeros[perto.time].faltas++; avisar(m, 'falta', perto.time, perto.id); if (a.tipo === 'penalti') avisar(m, 'penalti', p.time, p.id); parar(m, a.tipo, a.time, a.x, a.z); }
  else if (r < 0.8) { mostrar(m, p, false); parar(m, 'falta', outro(p.time), p.x, p.z, true); }
}
