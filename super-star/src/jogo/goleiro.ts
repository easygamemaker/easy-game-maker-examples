/** O goleiro: colocação, leitura do chute, salto com alcance real, encaixe e reposição. */
import { PREVE, rapidez } from './bola.ts';
import { CAMPO, DT, GOL, limitar, naArea, outro, sino } from './campo.ts';
import { ativos, pressao } from './chutes.ts';
import { distancia, frenteDe, gesticular } from './corpo.ts';
import { aoMundo, criarGesto, maosNoContato, viagemAteContato, type NomeGesto } from './gestos.ts';
import { avisar, tocou } from './posse.ts';
import { interceptar } from '../ia/time.ts';
import type { Atleta, Partida } from './tipos.ts';

/** Metros por segundo que o corpo ganha para o lado num salto, e quanto alcança parado. */
const SALTO = 5.9, PARADO = 0.62, MAXIMO = 2.75, /** Quem apostou no lado certo sai antes da batida; às vezes adivinha de vez. */ ADIANTA = [-0.035, -0.12] as const;
export interface Leitura { x: number; y: number; z: number; t: number; lado: number; folga: number; gol: boolean }

/** Onde e quando a mão pode encontrar a bola. Procura o ponto da trajetória com mais folga. */
export function lerChute(m: Partida, p: Atleta, atraso: number, maximo = MAXIMO): Leitura | null {
  const lado = -m.sentido[p.time], v = m.prev, gx = CAMPO.meioX; let cruza = -1;
  for (let i = 1; i < PREVE.n; i++) if (v[i * 3]! * lado >= gx) { cruza = i; break; }
  if (cruza < 0) return null;
  const zg = v[cruza * 3 + 2]!, yg = v[cruza * 3 + 1]!, gol = Math.abs(zg) < GOL.meia + 0.25 && yg < GOL.alto + 0.2; if (Math.abs(zg) > GOL.meia + 1.6 || yg > GOL.alto + 1.2) return null;
  let melhor: Leitura | null = null;
  for (let i = 1; i <= cruza; i++) {
    const x = v[i * 3]!, y = v[i * 3 + 1]!, z = v[i * 3 + 2]!, t = i * PREVE.dt, dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 1.6 || y > 2.75) continue;
    const l = Math.hypot(dz, Math.max(0, Math.abs(dx) - 0.7)), alto = Math.max(0, y - 1.9) * 0.6, preciso = Math.max(0, l - PARADO + alto) / SALTO + 0.1, folga = l > maximo ? -1 : t - atraso - preciso;
    if (!melhor || folga > melhor.folga) melhor = { x, y, z, t, lado: dz, folga, gol };
  }
  return melhor;
}

function escolher(l: Leitura, p: Atleta): { nome: NomeGesto; espelha: boolean } {
  const f = frenteDe(p), corpo = l.lado * -f.x, longe = Math.abs(l.lado), esq = corpo > 0;   // Positivo: à esquerda do goleiro.
  if (longe < 0.6) return { nome: l.y < 0.85 ? 'encaixa' : l.y > 1.75 ? 'agarra' : 'defesaAlta', espelha: false };
  if (longe < 1.15 && l.y > 0.7 && l.y < 1.7) return { nome: 'defesaLado', espelha: esq !== maosNoContato('defesaLado', false).x > 0 };
  if (l.y < 0.55) return { nome: 'mergulhoBaixo', espelha: !esq };
  return { nome: esq ? 'mergulhoE' : 'mergulhoD', espelha: false };
}

function saltar(m: Partida, p: Atleta, l: Leitura): void {
  p.rumo = Math.atan2(-Math.sign(p.x), 0); const e = escolher(l, p), g = gesticular(p, e.nome, e.espelha), maos = maosNoContato(e.nome, e.espelha), w = aoMundo(p.rumo, maos.x, maos.z);
  g.chave = Math.max(0.12, l.t); g.alvo = { x: l.x, y: l.y, z: l.z };
  // Sem folga, o corpo fica no caminho: a mão chega perto e a bola passa.
  const falta = limitar(-l.folga * SALTO * 0.75, 0, 0.8); let vx = l.x - w.x - p.x, vz = l.z - w.z - p.z - Math.sign(l.lado) * falta; const d = Math.hypot(vx, vz), max = 2.1; if (d > max) { vx *= max / d; vz *= max / d; }
  g.vai = { x: p.x + limitar(vx, -0.8, 0.8), z: p.z + vz }; g.sobe = limitar(l.y - maos.y, -0.35, 0.45); g.tocouBola = l.folga >= 0;
}

function defender(m: Partida, p: Atleta): void {
  const g = p.gesto!, b = m.bola; if (g.feito || !g.alvo) return;
  const d = Math.hypot(b.x - g.alvo.x, b.y - g.alvo.y, b.z - g.alvo.z);
  if (g.t < g.chave - DT && !(g.tocouBola && d < 0.25)) return;
  g.feito = true; if (!g.tocouBola || d > 0.9 || m.naMao) return;
  if (!tocou(m, p)) return;
  const v = rapidez(b), calmo = g.nome === 'encaixa' || g.nome === 'agarra' || g.nome === 'defesaAlta' || g.nome === 'defesaLado', segura = calmo ? limitar(1.35 - v / 30 + p.at.reflexo * 0.2, 0.1, 0.97) : limitar(0.75 - v / 34, 0.03, 0.6);
  if (m.tiro) { m.numeros[outro(p.time)].noGol++; m.numeros[p.time].defesas++; } avisar(m, 'defesa', p.time, p.id, v / 30); m.tiro = null; m.dono = null; m.receptor = -1; m.prevT = 0;
  if (m.sorte() < segura) { pegar(m, p); return; }
  // Espalma para fora do gol.
  const lado = Math.sign(g.alvo.z - p.z) || 1, dentro = -Math.sign(p.x), forca = 0.25 + m.sorte() * 0.25; b.x = p.x + dentro * Math.max(0.3, (b.x - p.x) * dentro); b.vx = dentro * (1.5 + m.sorte() * 5) * (Math.abs(g.alvo.z) > 2.2 && m.sorte() < 0.6 ? -0.3 : 1); b.vz = lado * (3 + v * forca); b.vy = 1.5 + m.sorte() * 3; b.giro = 0; p.livre = 0.5;
  if (b.vx * dentro < 0) b.vz = lado * Math.max(Math.abs(b.vz), (GOL.meia + 0.7 - Math.abs(g.alvo.z)) / 0.18);
}
export function pegar(m: Partida, p: Atleta): void { m.naMao = p; m.maoT = 0; m.dono = null; m.ultimo = p; m.receptor = -1; m.impedidos = []; m.tiro = null; p.pedido = null; }

/** Quer sair do gol: por conta própria ou a pedido do jogador. */
function alvoDoGoleiro(m: Partida, p: Atleta, sai: boolean): { x: number; z: number; corre: boolean } {
  const lado = -m.sentido[p.time], b = m.bola, gx = lado * CAMPO.meioX, dx = b.x - gx, d = Math.hypot(dx, b.z), perigo = m.dono && m.dono.time !== p.time;
  if (m.fase !== 'jogo') return { x: gx - lado * 0.4, z: m.barreira.length && m.parada ? -Math.sign(m.parada.z || 1) * 0.9 : 0, corre: false };
  const area = naArea(b.x, b.z, lado), solta = !m.dono;
  if ((solta && !m.tiro && area && b.y < 2.4) || (sai && d < 32)) {
    const meu = distancia(p, b) / 7; let deles = 9; for (const q of m.atletas) if (q.time !== p.time && !q.expulso) deles = Math.min(deles, distancia(q, b) / 7.5); if (meu < deles + 0.1 || sai) return { x: b.x + b.vx * 0.25, z: b.z + b.vz * 0.25, corre: true };
  }
  if (perigo && d < 17 && Math.abs(b.z) < 11) { let livre = true; for (const q of ativos(m, p.time)) if (!q.goleiro && Math.hypot(q.x - gx, q.z) < d - 0.5 && Math.abs(q.z - b.z) < 3.5) livre = false; if (livre) return { x: b.x - (dx / d) * 1.6, z: b.z - (b.z / d) * 1.6, corre: true }; }
  // No caminho entre a bola e o meio do gol, mais adiantado quando ela está longe.
  const sobe = d < 25 ? limitar(d * 0.13, 0.7, 2.6) : limitar(2.6 + (d - 25) * 0.16, 2.6, 11); return { x: gx + (dx / d) * sobe, z: limitar((b.z / d) * sobe, -GOL.meia + 0.4, GOL.meia - 0.4), corre: false };
}

export function passoGoleiro(m: Partida, p: Atleta, sai = false): void {
  const b = m.bola, dif = m.dif[p.time];
  if (m.naMao === p) { segurar(m, p); return; }
  if (p.gesto) { if (p.gesto.alvo && m.fase === 'jogo') defender(m, p); return; }
  if (m.dono === p) return;
  if (m.fase === 'jogo' && !m.dono && m.ultimo) {
    const desde = m.tiro ? m.tiro.t : 1, atraso = m.palpite && m.tiro ? ADIANTA[Math.abs(m.palpite) > 1 ? 1 : 0] : Math.max(0, dif.reacao * (1.25 - 0.5 * p.at.reflexo) - desde), l = m.ultimo.time === p.time && !m.tiro ? null : lerChute(m, p, atraso, m.palpite ? (Math.abs(m.palpite) > 1 ? 3.3 : 2.9) : MAXIMO);
    const aposta = m.tiro && m.tiro.t < 0.9 ? m.palpite : null;
    // No pênalti, quem aposta no lado errado já saltou quando vê a bola.
    if (l && aposta && Math.abs(l.lado) > 0.6 && Math.sign(l.z) !== Math.sign(aposta)) { m.palpite = null; saltar(m, p, { x: p.x, y: 0.9, z: p.z + Math.sign(aposta) * 2.3, t: 0.4, lado: Math.sign(aposta) * 2.3, folga: -0.05, gol: true }); return; }
    if (l) {
      if (atraso <= 0 || aposta) {
        const antes = Math.abs(l.lado) < 0.6 ? 0.3 : 0.42; if (l.t <= antes + DT) { saltar(m, p, l); return; }
        p.cmd = { mx: 0, mz: limitar(l.lado, -1, 1) * (Math.abs(l.lado) > 0.25 ? 1 : 0), corre: false, encara: true }; return;
      }
      p.cmd = { mx: 0, mz: 0, corre: false, encara: true }; return;
    }
    // Bola perto e solta na área: recolhe com as mãos.
    const lado = -m.sentido[p.time]; if (naArea(p.x, p.z, lado) && distancia(p, b) < 0.95 && b.y < 2.3 && p.livre <= 0 && !(m.ultimo.time === p.time && b.y < 0.4 && m.ultimo !== p)) { if (!tocou(m, p)) return; if (b.y < 0.5 || b.y > 1.6) { p.rumo = Math.atan2(b.x - p.x, b.z - p.z); const g = criarGesto(b.y < 0.5 ? 'encaixa' : 'agarra'); g.t = g.chave * 0.8; g.feito = true; p.gesto = g; } pegar(m, p); return; }
  }
  const dono = m.dono; if (dono && dono.time !== p.time && naArea(p.x, p.z, -m.sentido[p.time]) && distancia(p, b) < 1.15 && b.y < 1 && dono.dribla <= 0 && p.livre <= 0) { if (m.sorte() < 0.09 + p.at.reflexo * 0.06) { if (!tocou(m, p)) return; dono.livre = 0.6; const g = criarGesto('encaixa'); p.rumo = Math.atan2(b.x - p.x, b.z - p.z); g.t = g.chave * 0.7; g.feito = true; p.gesto = g; avisar(m, 'defesa', p.time, p.id, 0.3); pegar(m, p); return; } }
  if (m.receptor === p.id && !m.dono && m.fase === 'jogo') { const i = interceptar(m, p), x = i.x - p.x, z = i.z - p.z, l = Math.hypot(x, z) || 1; p.cmd = { mx: (x / l) * Math.min(1, l * 2), mz: (z / l) * Math.min(1, l * 2), corre: l > 3, encara: true }; return; }
  const a = alvoDoGoleiro(m, p, sai), dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz), k = d < 0.12 ? 0 : Math.min(1, d / 0.8) / d; p.cmd = { mx: dx * k, mz: dz * k, corre: a.corre, encara: true };
}

/** Bola nas mãos: escolhe quem está livre e repõe com arremesso ou chute longo. */
function segurar(m: Partida, p: Atleta): void {
  m.maoT += DT; const g = p.gesto, meu = m.humano.time === p.time && m.humano.sel === p.id, s = m.sentido[p.time];
  if (g?.nome === 'arremessa' || g?.nome === 'lancamento') return;
  if (g) return;
  if (!meu) p.cmd = { mx: m.maoT > 0.5 && p.x * s < -CAMPO.meioX + 12 ? s * 0.5 : 0, mz: 0, corre: false, encara: false };
  // Não sai da área com a bola nas mãos.
  if (!naArea(p.x + p.vx * 0.2, p.z + p.vz * 0.2, -s)) { p.vx = p.vz = 0; p.cmd = { ...p.cmd, mx: 0, mz: 0 }; }
  if (!p.pedido && (!meu || m.maoT > 6) && m.maoT > 1.3) {
    let bom: Atleta | null = null, nota = 0.55; for (const q of ativos(m, p.time)) { const d = distancia(p, q); if (q === p || d > 34 || d < 7) continue; const n = 1 - pressao(m, q) - d / 90 + q.x * s * 0.004; if (n > nota) { nota = n; bom = q; } }
    p.pedido = bom ? { acao: 'passe', forca: 0.5, mx: bom.x - p.x, mz: bom.z - p.z, vale: 1, alvo: bom.id } : { acao: 'lancamento', forca: 0.9, mx: s, mz: sino(m.sorte) * 0.6, vale: 1 };
  }
  const q = p.pedido; if (!q) return; if (q.acao === 'chute' || q.acao === 'enfiada') q.acao = 'lancamento';
  p.rumo = Math.hypot(q.mx, q.mz) > 0.2 ? Math.atan2(q.mx, q.mz) : Math.atan2(s, 0); const passe = q.acao === 'passe', novo = gesticular(p, passe ? 'arremessa' : 'lancamento'); if (passe) { const v = viagemAteContato('arremessa', false), w = aoMundo(p.rumo, v.x * 0.5, v.z * 0.5); novo.vai = { x: p.x + w.x, z: p.z + w.z }; }
}
