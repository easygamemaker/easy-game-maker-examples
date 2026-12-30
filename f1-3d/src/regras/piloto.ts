/** Quem dirige os carros do computador e o piloto automático dos boxes. Hot path: mutates in place for per-frame speed. */
import { LIMITE_DA_VIA } from './box.ts';
import { EIXOS, type Comando } from './carro.ts';
import { andar, angulo, limitar, suave } from './comum.ts';
import type { Corrida, Corredor } from './corrida.ts';
import { planejar } from './estrategia.ts';
import { aderencia } from './pneus.ts';

/** Quanto a vaga fica para o lado da garagem, em relação ao meio da via. */
export const RECUO_DA_VAGA = 4.2;
export const caminhoDoBox = (c: Corrida, q: Corredor, d: number): number => {
  const b = c.pista.box, falta = Math.abs(d - b.vaga(q.equipe));
  return b.desvio(d) + (q.servido ? (d < b.vaga(q.equipe) + 17 ? 1 : 0) * b.lado * RECUO_DA_VAGA * (1 - suave(3, 17, falta)) : b.lado * RECUO_DA_VAGA * (1 - suave(3, 17, falta)));
};
/** Vira para o ponto (s, lado) à frente. */
function mirar(c: Corrida, q: Corredor, s: number, lado: number, r: Comando): void {
  const m = c.pista.mundo(s, lado), dx = m.x - q.carro.x, dz = m.z - q.carro.z, d = Math.max(3, Math.hypot(dx, dz)), erro = angulo(Math.atan2(dx, dz) - q.carro.rumo);
  r.virar = limitar(Math.atan((EIXOS * 2 * Math.sin(erro)) / d) / q.carro.batente, -1, 1);
}
function ritmar(v: number, alvo: number, r: Comando): void {
  // Freio leve no fim: apertado e parado, ele engataria a ré.
  if (alvo <= 0) { r.acelerar = 0; r.frear = v > 3 ? 1 : 0.45; return; }
  const falta = alvo - v;
  r.acelerar = limitar(0.25 + falta * 0.6, 0, 1); r.frear = falta < -0.5 ? limitar((-falta - 0.5) * 0.35, 0, 1) : 0;
  if (r.frear > 0) r.acelerar = 0;
}

/** Velocidade que ainda dá tempo de frear para tudo o que vem adiante. */
export function possivel(c: Corrida, s: number, folga: number): number {
  let v = Infinity;
  for (let d = 0; d <= 200; d += 8) { const a = c.tracado.veloz(s + d) * folga; v = Math.min(v, Math.sqrt(a * a + 2 * 24 * d)); }
  return v;
}
/** Quanto da velocidade ideal o pneu permite. No molhado conta o pior eixo, com folga: o erro ali custa a asa. */
export function confianca(c: Corrida, q: Corredor): number {
  const w = c.ceu.agua, a = aderencia(q.pneus, 0, w) * (1 - 0.1 * q.carro.dano);
  return w === 0 ? Math.sqrt(a) : Math.min(a, aderencia(q.pneus, 1, w)) ** (0.5 + 0.2 * Math.min(1, w * 4));
}
/** Calcula a ajuda em `r`: a direção que acompanharia a pista no lado em que o carro já está, e o freio de segurança. */
export function ajudar(c: Corrida, q: Corredor, r: Comando): void {
  const olhar = limitar(6 + q.carro.vx * 0.36, 8, 38), meia = c.pista.largura / 2 - 1.8, s = q.s + olhar;
  mirar(c, q, s, limitar(q.lado * 0.7 + c.tracado.lado(s) * 0.3, -meia, meia), r);
  r.frear = c.opcoes.ajudas.freia ? limitar((q.carro.vx - possivel(c, q.s, 0.86 * (c.ceu.agua > 0 ? confianca(c, q) : 1))) * 0.3, 0, 1) : 0;
}
/** Junta o que o jogador pede com a ajuda. A mão dele sempre manda mais que ela. */
export function somarAjuda(meu: Comando, ajuda: Comando, guia: number, r: Comando): Comando {
  r.virar = limitar(meu.virar * (1 - 0.3 * guia) + ajuda.virar * guia, -1, 1); r.frear = Math.max(meu.frear, ajuda.frear); r.acelerar = ajuda.frear > 0.05 ? 0 : meu.acelerar; r.impulso = meu.impulso; r.marcha = meu.marcha;
  return r;
}

/** Leva o carro pela via, para na vaga e devolve à pista. */
export function automatico(c: Corrida, q: Corredor, r: Comando): Comando {
  const b = c.pista.box, d = c.pista.diferenca(q.s, 0), v = q.carro.vx, vaga = b.vaga(q.equipe);
  const olhar = Math.max(6, 4 + v * 0.35);
  mirar(c, q, q.s + olhar, caminhoDoBox(c, q, d + olhar), r);
  let alvo = d < b.limiteFim ? Math.sqrt((LIMITE_DA_VIA - 0.8) ** 2 + 2 * 22 * Math.max(0, b.limiteIni - 6 - d)) : 60;
  if (!q.servido) {
    // Vaga ocupada pelo companheiro: espera uns metros antes.
    const cheia = c.carros.some((o) => o !== q && o.equipe === q.equipe && o.estado === 'box'), falta = vaga - (cheia ? 9 : 0) - d;
    alvo = Math.min(alvo, falta > 0 ? Math.max(cheia && falta < 0.6 ? 0 : 0.7, Math.sqrt(2 * 9 * Math.max(0, falta - 0.25))) : 0);
  }
  for (const o of c.carros) {
    const f = c.pista.diferenca(o.s, q.s);
    if (o !== q && o.estado === 'pista' && c.naVia(o) && f > 0 && f < 14 && Math.abs(o.lado - q.lado) < 2.4) alvo = Math.min(alvo, Math.max(0, o.carro.vx + (f - 8)));
  }
  ritmar(v, alvo, r); r.impulso = false; r.marcha = 0;
  return r;
}

export function pensar(c: Corrida, q: Corredor, r: Comando): Comando {
  const p = c.pista, t = c.tracado, v = q.carro.vx, d = p.diferenca(q.s, 0), meia = p.largura / 2 - 1.4;
  decidirParada(c, q);
  const nivel = q === c.eu ? 0.85 : c.opcoes.nivel, olhar = limitar(5 + v * 0.42, 8, 42);
  const linha = t.lado(q.s + olhar);
  let alvo = t.veloz(q.s + v * 0.1) * (0.76 + 0.17 * nivel + 0.045 * q.piloto.ritmo) * confianca(c, q) * q.humor;
  let desvio = 0, preso = false;
  const largada = c.tempo < 6 ? limitar(1 - c.tempo / 6, 0, 1) : 0;
  for (const o of c.carros) {
    if (o === q || o.estado !== 'pista' || c.naVia(o)) continue;
    const f = p.diferenca(o.s, q.s), chega = v - o.carro.vx;
    if (f < -7 || f > 12 + Math.max(0, chega) * 1.6) continue;
    const meu = linha + q.fuga;
    if (f > 5.2) {
      if (Math.abs(o.lado - meu) < 2.7 && chega > -1.5) {
        // Passa pelo lado com mais espaço; sem espaço, espera atrás.
        const esq = meia - o.lado, dir = o.lado + meia, lado = q.fuga !== 0 && Math.min(esq, dir) > 2.6 ? Math.sign(q.fuga) : esq > dir ? 1 : -1;
        if (Math.max(esq, dir) > 2.6) desvio = o.lado + lado * 3 - linha;
        if (Math.abs(o.lado - q.lado) < 2.1 && f < 7 + Math.max(0, chega) * 0.9) { alvo = Math.min(alvo, o.carro.vx + (f - 7.5) * 0.8); preso = true; }
      }
    } else if (Math.abs(o.lado - q.lado) < 3.4) desvio = o.lado + (q.lado >= o.lado ? 3 : -3) - linha;
  }
  q.fuga = andar(q.fuga, desvio, (desvio === 0 ? 1.4 : 4.5) * c.passoDaMente);
  const onde = limitar((linha + q.fuga) * (1 - largada) + q.ladoInicial * largada, -meia, meia);
  // Fora da linha ideal a curva fica mais fechada.
  alvo *= 1 - 0.012 * Math.min(4, Math.abs(onde - linha)) * Math.min(1, Math.abs(p.em(q.s + olhar).curva) * 60);
  mirar(c, q, q.s + olhar, onde, r); ritmar(v, alvo, r);
  if (Math.abs(q.lado) > p.largura / 2 + 1) r.acelerar = Math.min(r.acelerar, 0.5);
  r.impulso = !preso && r.acelerar > 0.9 && v > 55 && q.carro.bateria > (q.fuga !== 0 ? 0.1 : 0.55); r.marcha = 0;
  if (q.pedido && !q.servido && d > p.box.ini - 420 && d < p.box.ini) ritmar(v, Math.min(alvo, Math.sqrt(LIMITE_DA_VIA ** 2 + 2 * 24 * Math.max(0, p.box.limiteIni - d))), r);
  return r;
}

/** Decide no fim de cada volta. Quem tem sorte ruim lê mal o céu e para cedo ou tarde demais. */
function decidirParada(c: Corrida, q: Corredor): void {
  const d = c.pista.diferenca(q.s, 0), b = c.pista.box;
  if (q.pedido || d < b.ini - 520 || d > b.ini - 430) return;
  const faltam = c.opcoes.voltas - q.volta - 1;
  if (faltam < 1) return;
  const p = planejar(c, q, 0.8 + 0.4 * q.sorte);
  // Sem reabastecer, todos ainda param uma vez: a troca é obrigatória. Com chuva a caminho, esperam por ela.
  const obriga = q.paradas === 0 && q.volta + 1 >= q.voltaDaParada && p.em === null;
  if (!c.opcoes.treino && (p.em === 0 || obriga)) c.pedir(q, { ...p.pedido, asa: q.carro.dano > 0.35 });
}
