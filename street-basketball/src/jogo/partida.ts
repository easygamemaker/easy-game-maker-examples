/** As regras do 2 contra 2, sem desenho nenhum. Hot path: mutates in place for per-frame speed. */
import { lancar, passarBola, type Batida, type Corpo } from './bola.ts';
import { ficha, type Ficha } from './equipes.ts';
import { PENDURA_MAX, PENDURA_MIN, duracao, escolherCravada, lugar, lugarDeCravar, maoNaChave, noAr, novoGesto, pendurar, pernaDe, quandoSolta, refeito, sobeParaCravar, soltarAro, subida, type Gesto, type Tipo, type Opcoes as OpcoesGesto } from './gestos.ts';
import { ARO_X, ARO_Y, BOLA_R, LADO, MEIO, PASSO, dist, distanciaDoAro, giroCurto, limitar, sorteio, valeTres, type Lado, type Ponto } from './quadra.ts';

export interface Comando { mx: number; mz: number; arrancar: boolean; arremessar: boolean; passar: boolean; roubar: boolean }
export const NADA: Readonly<Comando> = { mx: 0, mz: 0, arrancar: false, arremessar: false, passar: false, roubar: false };

export interface Atleta extends Ponto {
  readonly id: number; readonly time: 0 | 1; readonly ficha: Ficha;
  vx: number; vz: number; rumo: number;
  folego: number; seguidas: number; quente: boolean;
  gesto: Gesto | null;
  /** Segundos até poder tentar outro roubo ou toco. */
  espera: number;
  /** Proteção depois de um drible de efeito: ninguém rouba. */
  protegido: number;
  comando: Comando; antes: Comando;
  /** Segundos com o botão de arremesso apertado, e a qualidade ao soltar. */
  mira: { desde: number; qualidade: number | null };
  pontos: number; tocos: number; roubos: number; enterradas: number; tentativas: number; cestas: number;
}

export interface Bola extends Corpo {
  modo: 'mao' | 'arremesso' | 'passe' | 'solta';
  dono: number; ultimo: number; destino: number;
  /** Pontos que valem se cair, e a jogada que a lançou. */
  vale: 2 | 3; jogada: Tipo | null; tempo: number; tocouAro: boolean;
}

export type Evento =
  | { tipo: 'cesta'; quem: number; pontos: number; jogada: Tipo | null; distancia: number; quente: boolean }
  | { tipo: 'toco' | 'roubo' | 'empurrao' | 'rebote' | 'passe' | 'solta' | 'salta' | 'interceptou'; quem: number }
  | { tipo: 'irregular'; quem: number } | { tipo: 'estouro'; time: 0 | 1 } | { tipo: 'fogo'; quem: number }
  | { tipo: 'bate'; onde: Batida['tipo']; forca: number } | { tipo: 'comecou' } | { tipo: 'acabou' } | { tipo: 'prorrogacao' };

export interface Opcoes { duplas: readonly [readonly string[], readonly string[]]; segundos?: number; semente?: number; /** Sem salto inicial nem posse: a bola volta sempre para o time 0. */ treino?: boolean; /** No treino, faz o relógio correr. */ contaTempo?: boolean }

export const POSSE = 15;
const ACELERA = 16, RAIO = 0.36;

/** Quanto dois corpos sobrepostos se afastam por passo, em metros: devagar o bastante para não dar tranco. */
const EMPURRA = 0.06;
/** Espaço a mais em volta de quem salta, em metros: as pernas dobradas vão além do corpo. */
const PERNAS = 0.28;

export class Partida {
  readonly atletas: Atleta[];
  readonly bola: Bola;
  readonly placar: [number, number] = [0, 0];
  relogio: number; posse = POSSE; tempo = 0;
  fase: 'salto' | 'jogo' | 'fim' = 'salto';
  /** Depois da cesta, só este time pode pegar a bola. */
  reserva: { time: 0 | 1; ate: number } | null = null;
  /** Reposição depois da cesta: quem busca a bola, vai para trás da linha de fundo e passa. */
  reposicao: { quem: number; lado: Lado; desde: number } | null = null;
  eventos: Evento[] = [];
  readonly acaso: () => number;
  readonly treino: boolean;
  private readonly contaTempo: boolean;
  private depois = 0;
  private bolaAoAlto = 1.1;

  constructor(o: Opcoes) {
    this.acaso = sorteio(o.semente ?? 1);
    this.relogio = o.segundos ?? 120; this.treino = o.treino ?? false; this.contaTempo = !this.treino || (o.contaTempo ?? false);
    this.atletas = ([0, 1] as const).flatMap((t) => o.duplas[t].map((id, i) => {
      const s = t ? 1 : -1;
      return {
        id: 0, time: t, ficha: ficha(id), x: s * (i ? 0.62 : 3.2), z: i ? 0 : 2 * s, vx: 0, vz: 0, rumo: t ? -Math.PI / 2 : Math.PI / 2,
        folego: 1, seguidas: 0, quente: false, gesto: null, espera: 0, protegido: 0, comando: { ...NADA }, antes: { ...NADA }, mira: { desde: 0, qualidade: null },
        pontos: 0, tocos: 0, roubos: 0, enterradas: 0, tentativas: 0, cestas: 0,
      } as Atleta;
    })).map((a, id) => Object.assign(a, { id }));
    this.bola = { x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 0, modo: 'solta', dono: -1, ultimo: -1, destino: -1, vale: 2, jogada: null, tempo: 0, tocouAro: false };
    if (this.treino) { this.fase = 'jogo'; this.dar(this.atletas[0]!); }
  }

  /** O lado do aro que o time ataca. */
  ataque(time: 0 | 1): Lado { return time ? -1 : 1; }
  dono(): Atleta | null { return this.bola.modo === 'mao' ? this.atletas[this.bola.dono] ?? null : null; }
  parceiro(a: Atleta): Atleta | null { return this.atletas.find((b) => b.time === a.time && b !== a) ?? null; }
  rivais(a: Atleta): Atleta[] { return this.atletas.filter((b) => b.time !== a.time); }
  /** Time com a bola: o do dono ou o do último que a teve. */
  timeDaBola(): 0 | 1 | null { if (this.reserva) return this.reserva.time; const u = this.atletas[this.bola.modo === 'mao' ? this.bola.dono : this.bola.ultimo]; return u ? u.time : null; }

  passar(comandos: readonly Comando[], dt = PASSO): void {
    this.eventos = [];
    this.tempo += dt;
    if (this.fase === 'fim') { this.festejar(dt); return; }
    if (this.fase === 'salto') this.saltoInicial(dt);
    this.atletas.forEach((a, i) => { a.antes = a.comando; a.comando = { ...(comandos[i] ?? NADA) }; });
    for (const a of this.atletas) {
      a.espera = Math.max(0, a.espera - dt); a.protegido = Math.max(0, a.protegido - dt);
      if (a.gesto) this.gesticular(a, a.gesto, dt);
      else if (this.reposicao?.quem === a.id && this.dono() === a) this.buscarFundo(a, this.reposicao, dt);
      else if (this.fase === 'jogo') { this.agir(a); if (!a.gesto) this.vibrar(a); if (!a.gesto) this.mover(a, a.comando, dt); }
    }
    this.separar();
    this.voar(dt);
    if (this.fase === 'jogo') this.relogios(dt);
  }

  /** Depois da buzina: cada um termina o que fazia, e quem venceu comemora de frente para a câmera. */
  private festejar(dt: number): void {
    this.depois += dt;
    for (const a of this.atletas) {
      a.antes = a.comando; a.comando = { ...NADA };
      const vez = this.festejou.get(a.id) ?? { n: a.id % 2, em: 0.35 + a.id * 0.22 };
      if (a.gesto) { this.gesticular(a, a.gesto, dt); if (!a.gesto) this.festejou.set(a.id, { ...vez, em: this.depois }); }
      else if (this.depois >= vez.em && this.placar[a.time] > this.placar[a.time ? 0 : 1]) { this.festejou.set(a.id, { n: vez.n + 1, em: Infinity }); this.gesto(a, vez.n % 2 ? 'soco' : 'vibrar', 'festa', 0); }
      else this.mover(a, NADA, dt);
    }
    this.separar(); this.voar(dt);
  }
  private readonly festejou = new Map<number, { n: number; em: number }>();
  /** Quem acabou de fazer uma cesta bonita e até quando ainda pode vibrar. */
  private orgulho: { quem: number; ate: number } | null = null;

  /** Depois de enterrada ou bola de três, um soco no ar sem parar de correr. Qualquer botão interrompe. */
  private vibrar(a: Atleta): void {
    const o = this.orgulho;
    if (!o || o.quem !== a.id) return;
    this.orgulho = null;
    if (this.tempo <= o.ate && this.dono() !== a) this.gesto(a, 'soco', 'festa', a.rumo, { andando: true });
  }

  /** Leva a bola para trás da linha de fundo e passa ao parceiro; o botão de passe adianta. */
  private buscarFundo(a: Atleta, r: { lado: Lado; desde: number }, dt: number): void {
    const x = (MEIO + 0.55) * r.lado, z = a.z >= 0 ? Math.max(1.3, a.z) : Math.min(-1.3, a.z), dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), espera = this.tempo - r.desde;
    const fora = Math.abs(a.x) > MEIO + 0.2, mate = this.parceiro(a);
    this.mover(a, d > 0.2 ? { ...NADA, mx: (dx / d) * Math.min(1, d + 0.3), mz: (dz / d) * Math.min(1, d + 0.3) } : NADA, dt, null, d <= 0.6 && mate ? Math.atan2(mate.x - a.x, mate.z - a.z) : null);
    const pediu = a.comando.passar && !a.antes.passar, livre = !!mate && dist(a, mate) > 2.2 && dist(a, mate) < 11;
    if (fora && mate && !mate.gesto && ((pediu && espera > 0.5) || (livre && espera > 1.5) || espera > 3)) this.tocar(a);
  }

  // --- Bola -------------------------------------------------------------------------------

  private dar(a: Atleta): void {
    const b = this.bola, antes = this.atletas[b.ultimo];
    if (!antes || antes.time !== a.time || this.reserva || b.tocouAro) this.posse = POSSE;
    b.modo = 'mao'; b.dono = a.id; b.ultimo = a.id; b.destino = -1; b.tocouAro = false; b.jogada = null; b.vx = b.vy = b.vz = 0;
    if (this.repor && this.reserva && !this.treino) this.reposicao = { quem: a.id, lado: this.repor, desde: this.tempo };
    else if (this.reposicao && this.reposicao.quem !== a.id) this.reposicao = null;
    this.repor = null;
    this.reserva = null; a.mira = { desde: 0, qualidade: null };
  }

  /** Larga a bola da mão de alguém com um empurrão. */
  private soltar(a: Atleta, vx: number, vy: number, vz: number): void {
    const b = this.bola;
    b.modo = 'solta'; b.x = a.x + Math.sin(a.rumo) * 0.45; b.z = a.z + Math.cos(a.rumo) * 0.45; b.y = 0.9; b.vx = vx; b.vy = vy; b.vz = vz; b.dono = -1; b.tempo = 0; b.jogada = null;
  }

  private voar(dt: number): void {
    const b = this.bola;
    if (b.modo === 'mao') {
      const a = this.atletas[b.dono]!;
      b.x = a.x + Math.sin(a.rumo) * 0.4; b.z = a.z + Math.cos(a.rumo) * 0.4; b.y = 0.95;
      return;
    }
    b.tempo += dt;
    passarBola(b, dt, (e) => {
      if (e.tipo === 'cesta') this.cesta(e.lado); else this.eventos.push({ tipo: 'bate', onde: e.tipo, forca: e.forca });
      if (e.tipo === 'aro' || e.tipo === 'tabela') b.tocouAro = true;
      if (e.tipo !== 'cesta' && b.modo === 'arremesso' && e.tipo === 'chao') b.modo = 'solta';
    });
    if (this.fase !== 'jogo') return;
    if (b.modo === 'arremesso' && b.tocouAro && b.vy < 0 && b.y < ARO_Y - 0.1) b.modo = 'solta';
    if (b.modo === 'passe') { this.recebimento(); return; }
    if (b.modo === 'arremesso') return;
    let melhor: Atleta | null = null, perto = 0.85;
    for (const a of this.atletas) {
      if (this.reserva && this.reserva.time !== a.time && this.tempo < this.reserva.ate) continue;
      if (a.gesto && a.gesto.tipo !== 'toco') continue;
      if (a.id === b.ultimo && b.tempo < 0.35) continue;
      const alcance = a.ficha.altura * 1.28 + (a.gesto ? subida(a.gesto) + 0.35 : 0);
      const d = dist(a, b);
      if (b.y < alcance && d < perto) { perto = d; melhor = a; }
    }
    if (melhor) { const rebote = b.tocouAro && !this.reserva; this.dar(melhor); if (rebote) this.eventos.push({ tipo: 'rebote', quem: melhor.id }); }
  }

  private recebimento(): void {
    const b = this.bola, r = this.atletas[b.destino];
    for (const a of this.atletas) {
      if (a.id === b.ultimo || (a.gesto && a.gesto.tipo !== 'toco')) continue;
      const d = dist(a, b);
      if (a === r ? d < 0.75 : r && !this.reposicao && a.time !== r.time && d < 0.5 && b.tempo > 0.08 && this.acaso() < 0.05 + a.ficha.defesa * 0.12) {
        this.dar(a);
        if (a !== r) { a.roubos++; this.eventos.push({ tipo: 'interceptou', quem: a.id }); }
        return;
      }
    }
    if (b.tempo > 1.6 || b.y < BOLA_R * 1.5) b.modo = 'solta';
  }

  private cesta(lado: Lado): void {
    const b = this.bola, a = this.atletas[b.ultimo];
    if (!a || b.jogada === null || (this.fase !== 'jogo' && this.fase !== 'fim')) return;
    // Cesta contra conta para o adversário, como na rua.
    const time = this.ataque(a.time) === lado ? a.time : ((1 - a.time) as 0 | 1), jogada = b.jogada;
    b.jogada = null;
    this.placar[time] += b.vale;
    if (time === a.time) {
      a.pontos += b.vale; a.cestas++; a.seguidas++; if (jogada === 'enterrada') a.enterradas++;
      for (const o of this.atletas) if (o !== a) { o.seguidas = 0; if (o.time !== a.time) o.quente = false; }
      if (a.seguidas >= 3 && !a.quente) { a.quente = true; this.eventos.push({ tipo: 'fogo', quem: a.id }); }
    }
    if (jogada === 'enterrada' || b.vale === 3) this.orgulho = { quem: a.id, ate: this.tempo + 2.2 };
    this.eventos.push({ tipo: 'cesta', quem: a.id, pontos: b.vale, jogada, distancia: this.distanciaDoArremesso, quente: a.quente });
    b.modo = 'solta';
    if (this.relogio <= 0) { this.encerrar(); return; }
    this.reserva = this.treino ? { time: 0, ate: this.tempo + 9 } : { time: (1 - time) as 0 | 1, ate: this.tempo + 4 };
    this.repor = lado;
    this.posse = POSSE;
  }
  private distanciaDoArremesso = 0;
  /** Lado da última cesta, enquanto a bola não volta para a mão de alguém. */
  private repor: Lado | null = null;

  // --- Movimento --------------------------------------------------------------------------

  private mover(a: Atleta, c: Readonly<Comando>, dt: number, g: Gesto | null = null, olha: number | null = null): void {
    const com = this.bola.modo === 'mao' && this.bola.dono === a.id, m = Math.hypot(c.mx, c.mz), forca = Math.min(1, m);
    const corre = c.arrancar && forca > 0.2 && (a.folego > 0.02 || a.quente);
    a.folego = limitar(a.folego + (corre && !a.quente ? -dt / 4.5 : dt / 6), 0, 1);
    const livreDaBola = this.timeDaBola(), marca = !g && !com && livreDaBola !== null && livreDaBola !== a.time && !corre;
    // De lado e de costas ninguém corre como de frente.
    const frente = m > 1e-3 ? (c.mx * Math.sin(a.rumo) + c.mz * Math.cos(a.rumo)) / m : 1, deLado = marca || g ? 0.66 + 0.34 * limitar((frente - 0.25) / 0.5, 0, 1) : 1;
    const max = (3.7 + a.ficha.vel * 0.9) * (corre ? 1.32 : 1) * (com ? 0.94 : 1) * deLado * (g ? 0.85 : 1);
    const qx = m > 1e-3 ? (c.mx / m) * forca * max : 0, qz = m > 1e-3 ? (c.mz / m) * forca * max : 0;
    const dx = qx - a.vx, dz = qz - a.vz, d = Math.hypot(dx, dz), k = d > 0 ? Math.min(1, (ACELERA * dt) / d) : 0;
    a.vx += dx * k; a.vz += dz * k;
    a.x = limitar(a.x + a.vx * dt, -MEIO - 0.6, MEIO + 0.6); a.z = limitar(a.z + a.vz * dt, -LADO - 0.3, LADO + 0.3);
    // Marcando sem arrancar, o corpo fica de frente para a bola e anda de lado.
    let quer = a.rumo;
    if (g) quer = g.rumo;
    else if (olha !== null) quer = olha;
    else if (marca) quer = Math.atan2(this.bola.x - a.x, this.bola.z - a.z);
    else if (Math.hypot(a.vx, a.vz) > 0.5) quer = Math.atan2(a.vx, a.vz);
    else if (com) quer = Math.atan2(ARO_X * this.ataque(a.time) - a.x, -a.z);
    else quer = Math.atan2(this.bola.x - a.x, this.bola.z - a.z);
    a.rumo += limitar(giroCurto(a.rumo, quer), -11 * dt, 11 * dt);
  }

  private separar(): void {
    for (let i = 0; i < this.atletas.length; i++) for (let j = i + 1; j < this.atletas.length; j++) {
      const a = this.atletas[i]!, b = this.atletas[j]!;
      const va = a.gesto !== null && noAr(a.gesto), vb = b.gesto !== null && noAr(b.gesto);
      if ((va && vb) || a.gesto?.tipo === 'queda' || b.gesto?.tipo === 'queda') continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), falta = Math.min(RAIO * 2 + (va || vb ? PERNAS : 0) - d, EMPURRA);
      if (falta <= 0 || d < 1e-4) continue;
      // Quem está no ar segue o voo; quem está no chão cede espaço.
      const pa = va ? 0 : vb ? 1 : a.gesto ? 0 : b.gesto ? 1 : 0.5, nx = dx / d, nz = dz / d;
      a.x -= nx * falta * pa; a.z -= nz * falta * pa; b.x += nx * falta * (1 - pa); b.z += nz * falta * (1 - pa);
    }
    for (const a of this.atletas) { a.x = limitar(a.x, -MEIO - 1, MEIO + 1); a.z = limitar(a.z, -LADO - 0.6, LADO + 0.6); }
  }

  // --- Ações ------------------------------------------------------------------------------

  private agir(a: Atleta): void {
    const c = a.comando, o = a.antes, com = this.bola.modo === 'mao' && this.bola.dono === a.id;
    const apertou = (k: 'arremessar' | 'passar' | 'roubar'): boolean => c[k] && !o[k];
    if (com) {
      if (apertou('arremessar')) this.finalizar(a);
      else if (apertou('passar')) this.tocar(a);
      else if (apertou('roubar') && a.espera <= 0) this.driblar(a);
      return;
    }
    if (a.espera > 0) return;
    if (apertou('arremessar')) this.pular(a);
    else if (apertou('roubar')) { if (c.arrancar) this.empurrar(a); else this.roubar(a); }
  }

  private gesto(a: Atleta, nome: string, tipo: Tipo, rumo: number, extra: Partial<OpcoesGesto> = {}): Gesto {
    a.gesto = novoGesto(nome, tipo, { rumo, de: a, altura: a.ficha.altura, vel: { x: a.vx, z: a.vz }, ...extra });
    return a.gesto;
  }

  finalizar(a: Atleta): void {
    const lado = this.ataque(a.time), d = distanciaDoAro(a, lado), aro = { x: ARO_X * lado, z: 0 }, f = a.ficha, perna = pernaDe(f.altura);
    const rumo = Math.atan2(aro.x - a.x, aro.z - a.z), corre = Math.hypot(a.vx, a.vz) > 1.2;
    const atrasDoAro = (a.x - aro.x) * lado > -0.35;
    a.mira = { desde: this.tempo, qualidade: null }; a.tentativas++;
    this.bola.vale = valeTres(a, lado) ? 3 : 2; this.distanciaDoArremesso = d;
    this.eventos.push({ tipo: 'salta', quem: a.id });
    const alcance = 3 + f.enterrada * 2.3;
    if (!atrasDoAro && d < alcance && d > 0.9 && (a.comando.arrancar || a.quente) && f.enterrada > 0.4) {
      const nome = escolherCravada(Math.hypot(a.vx, a.vz) > 2.4, this.acaso());
      this.gesto(a, nome, 'enterrada', rumo, { aro, alvo: lugarDeCravar(aro, rumo), sobe: sobeParaCravar(nome, f.altura), inicio: nome === 'voadora' ? 0.2 : 0.08 });
    } else if (!atrasDoAro && d > 0.9 && d < (corre ? 3.4 : 1.7)) {
      const m = maoNaChave('bandeja', perna, rumo), folga = 0.55;
      this.gesto(a, 'bandeja', 'bandeja', rumo, { alvo: { x: aro.x - m.x - Math.sin(rumo) * folga, z: aro.z - m.z - Math.cos(rumo) * folga }, sobe: 0.28, inicio: 0.2 });
    } else {
      const longe = this.bola.vale === 3;
      this.gesto(a, longe ? 'arremessoLonge' : 'arremesso', 'arremesso', rumo, { sobe: 0.12, inicio: longe ? (corre ? 0 : 0.1) : corre ? 0.2 : 0.3, pulinho: corre ? 0.24 : 0 });
    }
  }

  private tocar(a: Atleta): void {
    const p = this.parceiro(a);
    if (!p) return;
    const rumo = Math.atan2(p.x - a.x, p.z - a.z), anda = Math.hypot(a.vx, a.vz) > 0.8;
    const costas = Math.abs(giroCurto(a.rumo, rumo)) > 1.9;
    this.gesto(a, costas ? 'passeCostas' : 'passe', 'passe', costas ? a.rumo : rumo, { inicio: 0.2, andando: anda && !costas });
  }

  private driblar(a: Atleta): void {
    const v = Math.hypot(a.vx, a.vz), rumo = v > 0.5 ? Math.atan2(a.vx, a.vz) : a.rumo;
    const nome = this.acaso() < 0.5 ? 'giro' : 'finta';
    a.protegido = 1; a.espera = 1.6;
    this.gesto(a, nome, 'drible', rumo, { inicio: nome === 'finta' ? 0.25 : 0.1 });
  }

  private pular(a: Atleta): void {
    const b = this.bola, alvo = this.dono() ?? b;
    const dx = alvo.x - a.x, dz = alvo.z - a.z, d = Math.hypot(dx, dz), k = Math.min(1, Math.max(0, d - 0.45) / Math.max(d, 0.01)) * Math.min(1, 1.3 / Math.max(d, 0.01));
    const nome = b.modo === 'solta' ? 'toco2' : this.acaso() < 0.5 ? 'toco1' : 'toco2';
    this.gesto(a, nome, 'toco', Math.atan2(dx, dz), { alvo: { x: a.x + dx * k, z: a.z + dz * k }, sobe: 0.25 + a.ficha.defesa * 0.3, inicio: nome === 'toco1' ? 0.18 : 0.15 });
    a.espera = 0.5; this.eventos.push({ tipo: 'salta', quem: a.id });
  }

  private roubar(a: Atleta): void {
    const alvo = this.dono() ?? this.bola;
    this.gesto(a, 'roubo', 'roubo', Math.atan2(alvo.x - a.x, alvo.z - a.z), { inicio: 0.28, andando: Math.hypot(a.vx, a.vz) > 0.8 });
    a.espera = 0.9;
  }

  private empurrar(a: Atleta): void {
    const perto = this.rivais(a).filter((r) => r.gesto?.tipo !== 'queda').sort((p, q) => dist(a, p) - dist(a, q))[0];
    const rumo = perto && dist(a, perto) < 2 ? Math.atan2(perto.x - a.x, perto.z - a.z) : a.rumo;
    this.gesto(a, 'passe', 'empurrao', rumo, { inicio: 0.2, andando: Math.hypot(a.vx, a.vz) > 0.8 });
    a.espera = 1.6; a.folego = Math.max(0, a.folego - 0.25);
  }

  derrubar(a: Atleta, rumo: number): void {
    if (this.bola.modo === 'mao' && this.bola.dono === a.id) this.soltar(a, Math.sin(rumo) * 2.5 + (this.acaso() - 0.5) * 2, 2.5, Math.cos(rumo) * 2.5 + (this.acaso() - 0.5) * 2);
    // A captura cai para trás: o corpo olha para quem empurrou.
    this.gesto(a, 'queda', 'queda', rumo + Math.PI);
    a.vx = a.vz = 0;
  }

  // --- Gestos em andamento ----------------------------------------------------------------

  private gesticular(a: Atleta, g: Gesto, dt: number): void {
    if (a.antes.arremessar && !a.comando.arremessar && !g.feito && a.mira.qualidade === null) this.julgarMira(a, g);
    g.t += dt;
    if (g.andando) this.mover(a, a.comando, dt, g);
    else {
      const p = lugar(g), ox = a.x, oz = a.z;
      a.x = limitar(p.x, -MEIO - 1, MEIO + 1); a.z = limitar(p.z, -LADO - 0.6, LADO + 0.6);
      a.vx = (a.x - ox) / dt; a.vz = (a.z - oz) / dt; a.rumo += limitar(giroCurto(a.rumo, g.rumo), -14 * dt, 14 * dt);
    }
    const com = this.bola.modo === 'mao' && this.bola.dono === a.id;
    if (g.tipo === 'toco') this.disputar(a, g);
    if (!g.feito && g.t >= quandoSolta(g)) {
      g.feito = true;
      if (com && (g.tipo === 'arremesso' || g.tipo === 'bandeja' || g.tipo === 'enterrada')) this.lancarAoAro(a, g);
      else if (com && g.tipo === 'passe') this.lancarPasse(a, g);
      else if (g.tipo === 'roubo') this.tentarRoubo(a);
      else if (g.tipo === 'empurrao') this.tentarEmpurrao(a, g);
    }
    // Pendurado: fica no aro enquanto segura o botão.
    if (g.pendura?.solta === null) { const h = g.t - quandoSolta(g); if ((h >= PENDURA_MIN && !a.comando.arremessar) || h >= PENDURA_MAX) soltarAro(g); }
    // Depois de soltar a bola e tocar o chão, o jogador já pode voltar a correr.
    const quer = Math.hypot(a.comando.mx, a.comando.mz) > 0.3, livre = g.feito && !noAr(g) && refeito(g) >= 1 && g.t > quandoSolta(g) + 0.14;
    if (g.tipo === 'festa' && this.fase === 'jogo' && (a.comando.arrancar || a.comando.arremessar || a.comando.passar || a.comando.roubar || this.dono() === a)) { a.gesto = null; return; }
    if (g.nome === 'queda' && g.t >= duracao(g)) { this.gesto(a, 'levantar', 'queda', g.rumo); return; }
    if (g.t >= duracao(g) || (livre && quer && g.tipo !== 'queda' && g.tipo !== 'festa')) { a.gesto = null; a.vx = limitar(a.vx, -5, 5); a.vz = limitar(a.vz, -5, 5); }
  }

  /** O ponto certo de soltar o botão é o alto do salto, pouco antes de a bola sair. */
  private julgarMira(a: Atleta, g: Gesto): void {
    const falta = quandoSolta(g) - 0.05 - g.t;
    a.mira.qualidade = g.t < 0.16 ? 0.5 : limitar(1 - Math.max(0, Math.abs(falta) - 0.045) / 0.3, 0, 1);
  }

  /** Aperto da marcação, de 0 (livre) a 1 (mão na cara). */
  pressao(a: Atleta): number {
    let p = 0;
    for (const r of this.rivais(a)) { const d = dist(a, r), salta = r.gesto?.tipo === 'toco' ? 1.35 : 1; p = Math.max(p, limitar((1.85 - d) / 1.3, 0, 1) * (0.55 + r.ficha.defesa * 0.45) * salta); }
    return limitar(p, 0, 1);
  }

  chance(a: Atleta, tipo: Tipo, qualidade: number): number {
    const d = this.distanciaDoArremesso, f = a.ficha, aperto = this.pressao(a);
    if (tipo === 'enterrada') return limitar(0.86 + f.enterrada * 0.14 - aperto * 0.12, 0, 1);
    let p = tipo === 'bandeja' ? 0.88 : d < 3 ? 0.74 : d < 6.25 ? 0.6 : d < 8.2 ? 0.48 : Math.max(0.03, 0.4 - (d - 8.2) * 0.09);
    p += (f.arremesso - 0.65) * 0.35 + (qualidade - 0.5) * 0.42 + (a.quente ? 0.22 : 0) - aperto * 0.28;
    if (qualidade > 0.97 && aperto < 0.45 && d < 8.2) p = Math.max(p, 0.95);
    return limitar(p, 0.02, 0.97);
  }

  private lancarAoAro(a: Atleta, g: Gesto): void {
    const b = this.bola, lado = this.ataque(a.time), m = maoNaChave(g.nome, g.perna, g.rumo);
    b.x = a.x + m.x; b.z = a.z + m.z; b.y = m.y + subida(g) + BOLA_R; b.modo = 'arremesso'; b.dono = -1; b.jogada = g.tipo; b.tempo = 0; b.tocouAro = false;
    const entra = this.acaso() < this.chance(a, g.tipo, a.mira.qualidade ?? (a.comando.arremessar ? 0.3 : 0.5));
    const giro = this.acaso() * Math.PI * 2, erro = entra ? this.acaso() * 0.045 : 0.2 + this.acaso() * 0.12;
    const ax = ARO_X * lado + Math.cos(giro) * erro, az = Math.sin(giro) * erro;
    if (g.tipo === 'enterrada') {
      b.x = ax; b.z = az; b.vx = 0; b.vz = 0; b.y = ARO_Y + (entra ? 0.07 : BOLA_R + 0.06); b.vy = entra ? -7 : -5.5;
      if (entra) pendurar(g, a.ficha.altura);
    }
    else lancar(b, ax, ARO_Y, az, g.tipo === 'bandeja' ? 0.35 : 0.75 + this.distanciaDoArremesso * 0.13);
    this.eventos.push({ tipo: 'solta', quem: a.id });
  }

  private lancarPasse(a: Atleta, g: Gesto): void {
    const p = this.parceiro(a), b = this.bola;
    if (!p) return;
    const m = maoNaChave(g.nome, g.perna, g.rumo);
    b.x = a.x + m.x; b.z = a.z + m.z; b.y = m.y; b.modo = 'passe'; b.dono = -1; b.destino = p.id; b.tempo = 0; b.jogada = null;
    const t = Math.max(0.22, dist(b, p) / 11), x = p.x + p.vx * t * 0.8, z = p.z + p.vz * t * 0.8;
    b.vx = (x - b.x) / t; b.vz = (z - b.z) / t; b.vy = (1.25 - b.y) / t + (9.81 * t) / 2;
    this.eventos.push({ tipo: 'passe', quem: a.id });
  }

  private tentarRoubo(a: Atleta): void {
    const d = this.dono();
    if (!d || d.time === a.time || this.reposicao?.quem === d.id || dist(a, d) > 1.45 || d.protegido > 0 || (d.gesto && noAr(d.gesto))) return;
    if (this.acaso() > 0.24 + a.ficha.defesa * 0.36 - d.ficha.vel * 0.12) return;
    a.roubos++; this.eventos.push({ tipo: 'roubo', quem: a.id });
    d.gesto = null; d.espera = 0.6; this.dar(a);
  }

  private tentarEmpurrao(a: Atleta, g: Gesto): void {
    for (const r of this.rivais(a)) {
      if (this.reposicao?.quem === r.id || dist(a, r) > 1.35 || r.gesto?.tipo === 'queda' || (r.gesto && noAr(r.gesto))) continue;
      if (Math.abs(giroCurto(g.rumo, Math.atan2(r.x - a.x, r.z - a.z))) > 0.9) continue;
      this.eventos.push({ tipo: 'empurrao', quem: a.id }); this.derrubar(r, g.rumo); return;
    }
  }

  /** Um salto no ar disputa a bola: toco no arremesso, rebote na bola solta. */
  private disputar(a: Atleta, g: Gesto): void {
    const b = this.bola;
    if (g.feito || !noAr(g)) return;
    const mao = a.ficha.altura * 1.3 + subida(g) + 0.3, d = this.dono();
    if (d && d.time !== a.time && d.gesto && !d.gesto.feito && (d.gesto.tipo === 'arremesso' || d.gesto.tipo === 'bandeja' || d.gesto.tipo === 'enterrada')) {
      if (dist(a, d) > 1.05 || quandoSolta(d.gesto) - d.gesto.t > 0.16) return;
      g.feito = true;
      const forca = d.gesto.tipo === 'enterrada' ? 0.08 + a.ficha.defesa * 0.36 - d.ficha.enterrada * 0.16 : 0.12 + a.ficha.defesa * 0.36;
      if (d.quente || this.acaso() > forca) return;
      this.bloquear(a, d); d.gesto.feito = true;
    } else if (b.modo === 'arremesso' && b.tempo < 1.2 && Math.hypot(b.x - a.x, b.z - a.z) < 0.6 && Math.abs(b.y - mao) < 0.5) {
      const autor = this.atletas[b.ultimo];
      if (!autor || autor.time === a.time) return;
      g.feito = true;
      if (b.vy < 0 && b.y > ARO_Y - 0.1 && b.jogada && Math.hypot(b.x - ARO_X * this.ataque(autor.time), b.z) < 0.9) {
        // Descendo para o aro: toco irregular, os pontos valem.
        this.eventos.push({ tipo: 'irregular', quem: a.id });
        b.x = ARO_X * this.ataque(autor.time); b.z = 0; b.y = ARO_Y + 0.05; b.vx = b.vz = 0; b.vy = -2;
      } else this.bloquear(a, autor);
    }
  }

  private bloquear(a: Atleta, autor: Atleta): void {
    const b = this.bola, r = a.rumo + (this.acaso() - 0.5) * 1.6;
    if (b.modo === 'mao') { b.x = (a.x + autor.x) / 2; b.z = (a.z + autor.z) / 2; b.y = a.ficha.altura * 1.4; }
    b.modo = 'solta'; b.dono = -1; b.ultimo = autor.id; b.jogada = null; b.tempo = 0; b.tocouAro = false;
    b.vx = Math.sin(r) * 4.5; b.vz = Math.cos(r) * 4.5; b.vy = 1.5;
    a.tocos++; autor.seguidas = 0; this.eventos.push({ tipo: 'toco', quem: a.id });
  }

  // --- Relógios ---------------------------------------------------------------------------

  private saltoInicial(dt: number): void {
    const b = this.bola, pivos = [this.atletas[1]!, this.atletas[this.atletas.length - 1]!];
    const antes = this.bolaAoAlto; this.bolaAoAlto -= dt;
    if (antes > 0.75 && this.bolaAoAlto <= 0.75) { b.vy = 6.4; b.y = 1.3; b.modo = 'solta'; b.tempo = 0; }
    if (antes > 0.45 && this.bolaAoAlto <= 0.45) for (const p of pivos) this.gesto(p, 'toco2', 'toco', p.rumo, { sobe: 0.3, inicio: 0.15 });
    if (this.bolaAoAlto > 0) { if (this.bolaAoAlto > 0.75) { b.y = 1.3; b.vy = 0; } return; }
    const [p, q] = pivos as [Atleta, Atleta];
    const ganha = this.acaso() < 0.5 + (p.ficha.altura - q.ficha.altura) * 0.8 + (p.comando.arremessar ? 0.15 : 0) ? p : q, alvo = this.parceiro(ganha) ?? ganha;
    b.x = 0; b.z = 0; b.y = 2.9; b.ultimo = ganha.id; b.destino = alvo.id; b.modo = 'passe'; b.tempo = 0;
    b.vx = (alvo.x - b.x) / 0.7; b.vz = (alvo.z - b.z) / 0.7; b.vy = (1.2 - b.y) / 0.7 + 9.81 * 0.35;
    this.fase = 'jogo'; this.eventos.push({ tipo: 'comecou' });
  }

  private relogios(dt: number): void {
    if (!this.contaTempo) return;
    this.relogio = Math.max(0, this.relogio - dt);
    const noVoo = this.bola.modo === 'arremesso' && this.bola.jogada !== null;
    if (!this.treino && !noVoo && !this.reserva && this.timeDaBola() !== null) this.posse = Math.max(0, this.posse - dt);
    if (this.relogio <= 0 && !noVoo) { this.encerrar(); return; }
    const d = this.dono();
    if (this.posse <= 0 && d) {
      this.eventos.push({ tipo: 'estouro', time: d.time });
      d.gesto = null; this.soltar(d, 0, 0.5, 0); this.reserva = { time: (1 - d.time) as 0 | 1, ate: this.tempo + 4 }; this.posse = POSSE;
    }
  }

  private encerrar(): void {
    if (!this.treino && this.placar[0] === this.placar[1]) { this.relogio = 30; this.eventos.push({ tipo: 'prorrogacao' }); return; }
    this.fase = 'fim'; this.eventos.push({ tipo: 'acabou' });
  }
}
