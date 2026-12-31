/** Movimento coletivo: quem aperta, quem cobre, quem marca, quem se oferece. Hot path: mutates in place for per-frame speed. */
import { PREVE } from '../jogo/bola.ts';
import { CAMPO, limitar, naArea, outro, type Time } from '../jogo/campo.ts';
import { ativos, pressao } from '../jogo/chutes.ts';
import { CORRIDA, distancia, frenteDe } from '../jogo/corpo.ts';
import { linhaImpedimento } from '../jogo/regras.ts';
import type { Atleta, Partida } from '../jogo/tipos.ts';
import { decidir, sair } from './decisao.ts';
import { alvoFormacao } from './formacao.ts';

/** Onde e em quanto tempo o atleta alcança a bola solta. */
export function interceptar(m: Partida, p: Atleta): { x: number; z: number; t: number } {
  const v = m.prev, topo = CORRIDA.pique * 0.92;
  for (let i = 1; i < PREVE.n; i += 2) { const x = v[i * 3]!, y = v[i * 3 + 1]!, z = v[i * 3 + 2]!, t = i * PREVE.dt; if (y > 1.9) continue; if (Math.hypot(x - p.x - p.vx * 0.15, z - p.z - p.vz * 0.15) - 0.5 <= topo * Math.max(0, t - 0.36)) return { x, z, t }; }
  const n = PREVE.n - 1; return { x: v[n * 3]!, z: v[n * 3 + 2]!, t: 4 + distancia(p, m.bola) * 0.1 };
}
function ir(p: Atleta, x: number, z: number, corre: boolean, encara = false, folga = 0.5): void {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), k = d < folga ? 0 : Math.min(1, d / 2.4 + 0.12) / d; p.cmd = { mx: dx * k, mz: dz * k, corre: corre && d > 2, encara };
}
export const sobComando = (m: Partida, p: Atleta): boolean => m.humano.time === p.time && m.humano.sel === p.id;

export function passoIA(m: Partida, time: Time): void {
  const time2 = ativos(m, time), dono = m.dono ?? m.naMao, posse: Time | null = dono ? dono.time : m.ultimo?.time ?? null, linha = time2.filter((p) => !p.goleiro);
  if (posse === time) atacar(m, time, linha); else defender(m, time, linha);
  if (!m.dono) novo.delete(m);
  if (!m.dono && !m.naMao && m.fase === 'jogo') buscar(m, time, linha);
}
/** Bola solta: vai quem chega primeiro, e o receptor do passe. */
function buscar(m: Partida, time: Time, linha: Atleta[]): void {
  let melhor: Atleta | null = null, t = 99, onde = { x: 0, z: 0 };
  for (const p of linha) { if (p.gesto) continue; const i = interceptar(m, p), nota = i.t - (p.id === m.receptor ? 0.6 : 0); if (nota < t) { t = nota; melhor = p; onde = i; } }
  if (melhor && !sobComando(m, melhor)) ir(melhor, onde.x, onde.z, true, false, 0.05);
  const r = m.receptor >= 0 ? m.atletas[m.receptor]! : null; if (r && r !== melhor && r.time === time && !sobComando(m, r) && !r.gesto) { const i = interceptar(m, r); ir(r, i.x, i.z, true, false, 0.05); }
}
/** Quem tinha a bola no passo anterior, para notar a chegada de um novo dono. */
const novo = new WeakMap<Partida, Atleta>();
function atacar(m: Partida, time: Time, linha: Atleta[]): void {
  const s = m.sentido[time], dono = m.dono, limite = Math.max(linhaImpedimento(m, time), m.bola.x * s, 0) - 0.5, fase = m.tempo * 0.35;
  const perto = dono ? [...linha].filter((p) => p !== dono).sort((a, b) => distancia(a, dono) - distancia(b, dono)).slice(0, 2) : [];
  for (const p of linha) {
    if (sobComando(m, p)) continue;
    if (p === dono) { if (p.pensa > 0.15 && novo.get(m) !== p) sair(m, p); novo.set(m, p); p.pensa -= 1 / 60; if (p.pensa <= 0 && !p.pedido && !p.gesto) decidir(m, p); continue; }
    const a = alvoFormacao(m, p, time); let { x, z } = a, corre = false;
    if (dono && perto.includes(p)) { const lado = Math.sign(p.z - dono.z || 1), dx = x - dono.x, dz = z - dono.z, d = Math.hypot(dx, dz) || 1; if (d > 15) { x = dono.x + (dx / d) * 13; z = dono.z + (dz / d) * 11 + lado * 3; } if (pressao(m, p) > 0.4) z += lado * 3; }
    // Atacantes alternam pedir a bola no pé e correr nas costas da defesa.
    if (p.papel >= 8 && dono) { const onda = Math.sin(fase * 2.1 + p.papel * 2.4); if (onda > 0.2) { x = s * Math.min(CAMPO.meioX - 6, limite + 4); corre = true; } else if (onda < -0.5) x -= s * 6; if (dono.x * s > 30 && Math.abs(dono.z) > 12 && p !== dono) { x = s * (CAMPO.meioX - (p.papel === 9 ? 7 : 11)); z = z * 0.3 - Math.sign(dono.z) * (p.papel === 9 ? 1 : 5); corre = true; } }
    // Ninguém fica parado: todos procuram espaço em volta do seu lugar.
    x += Math.sin(fase * 3.1 + p.id * 1.9) * 3.2; z += Math.cos(fase * 2.6 + p.id * 2.7) * 3.2;
    if (x * s > limite) x = limite * s;
    ir(p, limitar(x, -CAMPO.meioX + 1, CAMPO.meioX - 1), limitar(z, -CAMPO.meioZ + 1, CAMPO.meioZ - 1), corre || Math.hypot(x - p.x, z - p.z) > 14, Math.hypot(x - p.x, z - p.z) < 2.5, 0.8);
  }
}
function defender(m: Partida, time: Time, linha: Atleta[]): void {
  const s = m.sentido[time], dif = m.dif[time], b = m.bola, dono = m.dono, gx = -s * CAMPO.meioX, livres = linha.filter((p) => !p.gesto), nota = (p: Atleta): number => distancia(p, b) + Math.max(0, (p.x - b.x) * s) * 0.9;
  const ordem = [...livres].sort((p, q) => nota(p) - nota(q)), humano = m.humano.time === time ? m.atletas[m.humano.sel]! : null, marca = new Set<number>();
  // Se quem joga já está em cima da bola, o time só cobre.
  let aperta = m.naMao ? null : ordem[0] ?? null; if (aperta && aperta === humano) aperta = b.x * s < -22 ? ordem[1] ?? null : null; else if (humano && aperta && nota(humano) < 3 && b.x * s > -22) aperta = null; const cobre = ordem.find((p) => p !== aperta && p !== humano) ?? null;
  for (const p of linha) {
    if (sobComando(m, p) || p.gesto) continue;
    if (p === aperta && dono) { apertar(m, p, dono, dif.pressao, gx); continue; }
    const a = alvoFormacao(m, p, outro(time));
    if (p === cobre && dono) { const dx = gx - b.x, dz = -b.z, d = Math.hypot(dx, dz) || 1; ir(p, b.x + (dx / d) * 5.5, b.z + (dz / d) * 5.5, distancia(p, b) > 9, true); continue; }
    // Marca o adversário mais perto do seu lugar, entre ele e o gol.
    let alvo: Atleta | null = null, melhor = 10; for (const q of m.atletas) { if (q.time === time || q.goleiro || q.expulso || q === dono || marca.has(q.id)) continue; const d = Math.hypot(q.x - a.x, q.z - a.z) - (naArea(q.x, q.z, -s) ? 4 : 0); if (d < melhor) { melhor = d; alvo = q; } }
    let { x, z } = a; if (alvo) { marca.add(alvo.id); const dx = gx - alvo.x, dz = -alvo.z, d = Math.hypot(dx, dz) || 1, perigo = limitar((alvo.x * -s - 5) / 28, 0, 1), cola = 0.22 + 0.62 * perigo * perigo, junto = 3.2 - 2.1 * perigo; x += (alvo.x + (dx / d) * junto - x) * cola; z += (alvo.z + (dz / d) * junto - z) * cola; }
    const d = Math.hypot(x - p.x, z - p.z); ir(p, x, z, d > 7 || (p.x - b.x) * s > 2, d < 5, 0.4);
  }
}
/** Chega no portador pelo lado do gol, freia, e só então dá o bote. */
function apertar(m: Partida, p: Atleta, dono: Atleta, pressa: number, gx: number): void {
  const b = m.bola, dx = gx - dono.x, dz = -dono.z, d = Math.hypot(dx, dz) || 1, longe = distancia(p, dono), t = limitar(longe / 9, 0, 0.7), fundo = limitar((dono.x * -m.sentido[p.time] + 12) / 24, 0, 1), frente = (longe > 5 ? 2.6 : 1.15) + (1 - fundo) * 3.6 * (1.3 - Math.min(1, pressa)); ir(p, dono.x + dono.vx * t + (dx / d) * frente, dono.z + dono.vz * t + (dz / d) * frente, longe > 3 || Math.hypot(dono.vx, dono.vz) > 6, true, 0.15);
  if (p.livre > 0 || p.pedido || dono.gesto?.feito) return; const alcance = distancia(p, b), r = m.sorte(), area = naArea(b.x, b.z, Math.sign(gx)), f = frenteDe(p), vejo = f.x * (b.x - p.x) + f.z * (b.z - p.z) > 0;
  if (alcance < 1.4 && vejo && r < pressa * 0.03 * (area ? 0.7 : 1)) p.pedido = { acao: 'bote', forca: 0, mx: 0, mz: 0, vale: 0.2 };
  else if (alcance > 1.4 && alcance < 3 && !area && p.amarelos === 0 && Math.hypot(dono.vx, dono.vz) > 5.5 && r < pressa * 0.004) p.pedido = { acao: 'carrinho', forca: 0, mx: 0, mz: 0, vale: 0.2 };
}
