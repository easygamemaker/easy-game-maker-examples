/** O computador joga pelos mesmos botões do jogador: devolve um comando por atleta. */
import { ARO_X, MEIO, dist, distanciaDoAro, limitar, type Ponto } from './quadra.ts';
import { quandoSolta } from './gestos.ts';
import { NADA, type Atleta, type Comando, type Partida } from './partida.ts';

export interface Cabeca { proxima: number; alvo: Ponto; arranca: boolean; aperta: 'arremessar' | 'passar' | 'roubar' | null; solta: number; seguraBola: number; armar: number; gira: number; crava: boolean }
export const novaCabeca = (): Cabeca => ({ proxima: 0, alvo: { x: 0, z: 0 }, arranca: false, aperta: null, solta: 0, seguraBola: 0, armar: 0, gira: 1, crava: false });

const ate = (a: Ponto, p: Ponto, perto = 0.25): { mx: number; mz: number } => {
  const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), f = limitar(d / 0.9, 0, 1);
  return d < perto ? { mx: 0, mz: 0 } : { mx: (dx / d) * f, mz: (dz / d) * f };
};

/** `solta`: erro, em segundos, ao largar o botão; zero quando não há arremesso.
 * `nivel` de 0 (iniciante) a 1 (final do campeonato). */
export function pensar(p: Partida, a: Atleta, c: Cabeca, nivel: number, dt: number): Comando {
  if (p.fase !== 'jogo') return { ...NADA };
  const com = p.dono() === a, r = p.acaso;
  // Ao receber, decide quanto tempo vai armar a jogada e se vai cravar ou deixar a bandeja.
  if (com && c.seguraBola === 0) { c.armar = 0.5 + r() * 2.4; c.gira = r() < 0.5 ? 1 : -1; c.crava = r() < a.ficha.enterrada * 0.75 - 0.12; }
  c.seguraBola = com ? c.seguraBola + dt : 0;
  if (a.gesto) {
    // Segura o botão até perto do ponto certo; o erro diminui com o nível.
    const segura = c.solta !== 0 && a.gesto.t < quandoSolta(a.gesto) - 0.05 + c.solta;
    if (!segura) c.solta = 0;
    const pendurado = a.gesto.pendura?.solta === null && a.gesto.t - quandoSolta(a.gesto) < 0.1 + c.armar * 0.28;
    return { ...NADA, arremessar: segura || pendurado, mx: a.gesto.feito ? 0.5 * Math.sign(-a.x) : 0 };
  }
  c.proxima -= dt; c.aperta = null;
  if (c.proxima <= 0) {
    c.proxima = 0.16 + (1 - nivel) * 0.2 + r() * 0.1;
    if (com) atacar(p, a, c, nivel); else if (p.timeDaBola() === a.time) apoiar(p, a, c); else defender(p, a, c, nivel);
  } else if (!com && p.timeDaBola() !== a.time) reagir(p, a, c, nivel);
  const m = ate(a, c.alvo), cmd: Comando = { ...NADA, ...m, arrancar: c.arranca };
  const aperta = c.aperta as Cabeca['aperta'];
  if (aperta) cmd[aperta] = true;
  return cmd;
}

function atacar(p: Partida, a: Atleta, c: Cabeca, nivel: number): void {
  const r = p.acaso, lado = p.ataque(a.time), aro = { x: ARO_X * lado, z: 0 }, d = distanciaDoAro(a, lado), aperto = p.pressao(a), mate = p.parceiro(a);
  const urgente = p.posse < 3 || p.relogio < 2.5;
  // Caminho até o aro: quem está no corredor entre o atleta e a cesta.
  const fechado = p.rivais(a).filter((q) => { const t = limitar(((q.x - a.x) * (aro.x - a.x) + (q.z - a.z) * (aro.z - a.z)) / (d * d + 1e-6), 0, 1); return t > 0.03 && Math.hypot(a.x + (aro.x - a.x) * t - q.x, a.z + (aro.z - a.z) * t - q.z) < 1; }).length;
  const chuta = (): void => { c.aperta = 'arremessar'; c.solta = (r() - 0.5) * (0.5 - nivel * 0.34) || 0.001; };
  const solto = fechado === 0 && p.rivais(a).every((q) => dist(q, aro) > d - 0.6);
  // Armando: cuida da bola em volta do arco, muda de lado e procura o parceiro.
  if (!solto && !urgente && d < 8.6 && c.seguraBola < c.armar) {
    const mateLivre = mate && !mate.gesto && p.pressao(mate) < Math.max(0.35, aperto) && dist(a, mate) > 2.4;
    if (mateLivre && c.seguraBola > 0.45 && r() < 0.16 + nivel * 0.1) { c.aperta = 'passar'; return; }
    if (d < 7.4 && aperto < 0.12 && c.seguraBola > 0.4 && r() < a.ficha.arremesso * 0.4) { chuta(); return; }
    if (r() < 0.12) c.gira = c.gira > 0 ? -1 : 1;
    const ang = Math.atan2(a.z, (aro.x - a.x) * lado) + c.gira * 0.5, raio = 6.4;
    c.alvo = { x: aro.x - lado * Math.cos(limitar(ang, -1.15, 1.15)) * raio, z: limitar(Math.sin(limitar(ang, -1.15, 1.15)) * raio, -5.2, 5.2) };
    c.arranca = false; return;
  }
  if (c.crava && d < 2.7 + a.ficha.enterrada * 2 && d > 1 && a.comando.arrancar && (fechado === 0 || r() < 0.12)) { chuta(); c.arranca = true; return; }
  if (d < (c.crava ? 1.9 : 3)) { chuta(); if (!c.crava) c.arranca = false; return; }
  const gosta = a.ficha.arremesso * (d < 6.2 ? 0.75 : d < 7.6 ? 0.8 : 0.03) * (1 - aperto * 0.8);
  if (d < 8 && c.seguraBola > 0.5 && r() < gosta * (0.5 + nivel * 0.4)) { chuta(); return; }
  if (urgente && (d < 9.5 || p.relogio < 1.4)) { chuta(); return; }
  if (mate && c.seguraBola > 0.9 && !mate.gesto) {
    const melhor = p.pressao(mate) < aperto - 0.25 && distanciaDoAro(mate, lado) < d + 3;
    if (melhor && r() < 0.18 + nivel * 0.25) { c.aperta = 'passar'; return; }
  }
  if (aperto > 0.5 && a.espera <= 0 && r() < 0.1 + nivel * 0.12) { c.aperta = 'roubar'; return; }
  // Contorna o marcador por fora em vez de bater nele.
  const lateral = fechado ? (a.z >= 0 ? 1 : -1) * (1.6 + r() * 1.6) : 0;
  c.alvo = d > 7 ? { x: aro.x - lado * 5.2, z: limitar(a.z * 0.6 + lateral, -5, 5) } : { x: aro.x - lado * 0.6, z: lateral * 0.7 };
  c.arranca = (d < 6.5 && fechado < 2 && a.folego > 0.2) || (d > 9 && a.folego > 0.7);
}

function apoiar(p: Partida, a: Atleta, c: Cabeca): void {
  const b = p.bola, lado = p.ataque(a.time), dono = p.dono(), r = p.acaso;
  if (p.reposicao && dono) { c.alvo = { x: p.reposicao.lado * (MEIO - 4.6), z: dono.z > 0 ? 2.4 : -2.4 }; c.arranca = false; return; }
  if (!dono) {
    const mate = p.parceiro(a);
    if (b.modo === 'passe' && b.destino === a.id) { c.alvo = { x: b.x + b.vx * 0.12, z: b.z + b.vz * 0.12 }; c.arranca = false; return; }
    if (b.modo !== 'passe' && (!mate || dist(a, b) <= dist(mate, b) + 0.2)) { c.alvo = { x: b.x + b.vx * 0.2, z: b.z + b.vz * 0.2 }; c.arranca = true; return; }
  }
  const ref = dono ?? b, abre = ref.z > 0 ? -1 : 1;
  const pontos = [{ x: lado * (ARO_X - 0.4), z: abre * 5.2 }, { x: lado * (ARO_X - 4.6), z: abre * 4.4 }, { x: lado * (ARO_X - 2), z: abre * 1.8 }];
  if (dist(a, c.alvo) < 0.7 || r() < 0.06 || Math.sign(c.alvo.x) !== lado) c.alvo = pontos[Math.floor(r() * 3)]!;
  c.arranca = dist(a, c.alvo) > 5 && a.folego > 0.3;
}

function marcado(p: Partida, a: Atleta): Atleta | null {
  const mate = p.parceiro(a), rivais = p.rivais(a);
  if (!mate || rivais.length < 2) return p.dono() ?? rivais[0] ?? null;
  const [q, s] = rivais as [Atleta, Atleta];
  return dist(a, q) + dist(mate, s) <= dist(a, s) + dist(mate, q) ? q : s;
}

function defender(p: Partida, a: Atleta, c: Cabeca, nivel: number): void {
  const b = p.bola, mate = p.parceiro(a), dono = p.dono();
  if (!dono && b.modo !== 'passe' && !p.reserva && (!mate || dist(a, b) <= dist(mate, b) + 0.2)) { c.alvo = { x: b.x + b.vx * 0.2, z: b.z + b.vz * 0.2 }; c.arranca = true; return; }
  // Na reposição a defesa volta e se arruma antes de apertar.
  if (p.reposicao || p.reserva) {
    const l = -p.ataque(a.time); c.alvo = { x: l * (mate && mate.id < a.id ? 5.2 : 3), z: mate && mate.id < a.id ? 1.6 : -1.6 };
    c.arranca = dist(a, c.alvo) > 6 && a.folego > 0.3; return;
  }
  const m = marcado(p, a);
  if (!m) return;
  const aro = { x: -ARO_X * p.ataque(a.time), z: 0 }, d = dist(m, aro), folga = m === dono ? 1.75 - nivel * 0.75 : 2;
  const k = Math.min(0.8, folga / Math.max(d, 0.5));
  c.alvo = { x: m.x + m.vx * 0.18 + (aro.x - m.x) * k, z: m.z + m.vz * 0.18 + (aro.z - m.z) * k };
  c.arranca = dist(a, c.alvo) > 2.4 - nivel && a.folego > 0.1;
  if (m === dono && dist(a, m) < 1.4 && a.espera <= 0) {
    if (p.acaso() < 0.03 + nivel * 0.07) { c.aperta = 'roubar'; c.arranca = false; }
    else if (p.acaso() < 0.002 + nivel * 0.004) { c.aperta = 'roubar'; c.arranca = true; }
  }
}

/** Fora da hora de pensar, só o reflexo: pular quando o arremesso sai por perto. */
function reagir(p: Partida, a: Atleta, c: Cabeca, nivel: number): void {
  const d = p.dono();
  if (a.espera > 0) return;
  if (d?.gesto && ['arremesso', 'bandeja', 'enterrada'].includes(d.gesto.tipo) && !d.gesto.feito && dist(a, d) < 2) {
    const falta = quandoSolta(d.gesto) - d.gesto.t;
    if (falta < 0.42 && falta > 0.2 && p.acaso() < 0.02 + nivel * 0.09) c.aperta = 'arremessar';
  } else if (p.bola.modo !== 'mao' && p.bola.tocouAro && dist(a, p.bola) < 1.3 && p.bola.y > 2.4 && p.bola.vy < 0 && p.acaso() < 0.1) c.aperta = 'arremessar';
}
