/** Decide o que o narrador diz e quando: guarda a partida na memória, não repete a fala e deixa o lance importante cortar o comum. */
import { CAMPO, type Time } from '../jogo/campo.ts';
import type { Evento, Partida } from '../jogo/tipos.ts';
import { doTime, FALAS, nomeDaFala, type Assunto } from './falas.ts';

/** 0 enche o silêncio, 1 conta o lance, 2 é lance importante, 3 corta qualquer outra fala. */
export type Peso = 0 | 1 | 2 | 3;
export interface Fala { id: string; /** Corta a que estiver no ar. */ corta: boolean }
interface Espera { assunto: Assunto; n?: number; /** Gravação certa, como a do nome de um time. */ id?: string; peso: Peso; vale: number; atraso: number }
/** Silêncio entre duas falas comuns e até puxar assunto, em segundos. */
const RESPIRO = 1.1, SILENCIO = 6, PLACAR = 45, PERTO = 24, ULTIMA_PARTE = 0.88;

export class Locutor {
  private fila: Espera[] = []; private resta = 0; private pesoNoAr: Peso = 0; private calado = 0;
  private readonly ditas = new Map<Assunto, number[]>(); private passes = 0; private dono: Time | null = null; private avisouReta = false; private avancou = 0; private roubou = -9; private falouPlacar = 0; private times: readonly [string, string] = ['', '']; private cobrou = false;
  /** Quem estava atrás na última diferença: quando passa à frente, é virada. */
  private atras: Time | null = null;
  /** `dura` diz quantos segundos tem cada gravação. Zero ou ausente: a fala não existe e é pulada. */
  constructor(private readonly dura: Readonly<Record<string, number>>, private readonly sorte: () => number = Math.random) {}

  /** `times`: o id de cada um, ou vazio quando o nome foi trocado por quem joga. */
  comecar(clima: 'dia' | 'noite' | 'chuva', times: readonly [string, string] = ['', '']): void {
    this.times = times; this.falouPlacar = 0; this.cobrou = false;
    this.fila = []; this.resta = 0; this.calado = 0; this.passes = 0; this.dono = null; this.avisouReta = false; this.avancou = 0; this.roubou = -9; this.atras = null;
    this.dizer('inicio', 2, 4, 0.4); if (clima !== 'dia') this.dizer(clima, 1, 9, 0);
  }
  /** Quem joga pulou a cena: o que ainda esperava perdeu o sentido. */
  esquecer(): void { this.fila = []; }

  ouvir(e: Evento, m: Partida): void {
    const d = m.disputa; if (e.nome === 'corte') this.cobrou = m.parada?.tipo === 'falta'; else if (e.nome === 'passe' || e.nome === 'toque') this.cobrou = false;
    switch (e.nome) {
      case 'gol': this.gol(e, m); break;
      case 'defesa': if (d) this.dizer('perdeu', 3); else this.dizer('defesa', e.forca > 0.35 ? 3 : 2, 1); break;
      case 'trave': this.dizer(d ? 'perdeu' : 'trave', 3); break;
      case 'fora': this.dizer(d ? 'perdeu' : 'fora', 2, 1.6); break;
      case 'chute': if (!d) this.dizer('chute', 2, 0.25); break;
      case 'penalti': this.dizer('penalti', 3); this.dizer('marca', 1, 6); break;
      case 'vermelho': this.dizer('vermelho', 3, 5, 0.6); break;
      case 'amarelo': this.dizer('amarelo', 2, 4, 0.8); break;
      case 'falta': this.dizer(m.parada?.tipo === 'falta' && this.deFrente(m) ? 'perigo' : 'falta', 2, 1.5, 0.35); break;
      case 'impedimento': this.dizer('impedido', 2, 1.5, 0.3); break;
      case 'simulacao': this.dizer('simula', 2, 2); break;
      case 'vantagem': this.dizer('vantagem', 1, 0.8); break;
      case 'escanteio': this.dizer('escanteio', 1, 1.6, 0.3); break;
      case 'lateral': this.dizer('lateral', 0, 0.4); break;
      case 'tiroMeta': if (this.sorte() < 0.5) this.dizer('meta', 0, 0.8, 0.5); break;
      case 'desarme': this.trocou(e.time); this.roubou = m.tempo; if (this.sorte() < 0.35) this.dizer('desarme', 1, 0.5); break;
      case 'toque': if (e.quem >= 0) this.trocou(e.time); break;
      case 'passe': this.trocou(e.time); this.passes++; if (this.passes >= 3 && this.passes % 3 === 0) this.dizer('toca', 0, 0.6); break;
      case 'intervalo': this.intervalo(m); break;
      case 'fim': this.fim(m); break;
      default: break;
    }
  }
  /** Chamado a cada quadro. Devolve a fala que começa agora, se houver. */
  passar(dt: number, m: Partida): Fala | null {
    this.resta = Math.max(0, this.resta - dt); this.calado = this.resta > 0 ? 0 : this.calado + dt; this.avancou = Math.max(0, this.avancou - dt); this.olhar(m);
    for (const f of this.fila) if (f.atraso > 0) f.atraso -= dt; else f.vale -= dt;
    this.fila = this.fila.filter((f) => f.vale > 0);
    const pronta = this.fila.filter((f) => f.atraso <= 0).sort((a, b) => b.peso - a.peso)[0]; if (!pronta) return null;
    const corta = this.resta > 0; if (corta ? pronta.peso < 2 || pronta.peso <= this.pesoNoAr : pronta.peso < 2 && this.calado < RESPIRO) return null;
    this.fila = this.fila.filter((f) => f !== pronta); const id = pronta.id ? ((this.dura[pronta.id] ?? 0) > 0 ? pronta.id : null) : this.escolher(pronta.assunto, pronta.n); if (!id) return null;
    this.resta = this.dura[id]!; this.pesoNoAr = pronta.peso; this.calado = 0; return { id, corta };
  }
  replay(): void { this.dizer('denovo', 2, 3, 0.2); }

  private dizer(assunto: Assunto, peso: Peso, vale = 1.5, atraso = 0, n?: number): void { this.fila.push({ assunto, peso, vale, atraso, ...(n === undefined ? {} : { n }) }); }
  /** A que foi dita há mais tempo, com um pouco de sorteio entre as nunca ditas. */
  private escolher(a: Assunto, n?: number): string | null {
    const todas = FALAS[a].map((_, i) => i).filter((i) => (n === undefined || i === n) && (this.dura[nomeDaFala(a, i)] ?? 0) > 0); if (!todas.length) return null;
    const ditas = this.ditas.get(a) ?? [], novas = todas.filter((i) => !ditas.includes(i)), i = novas.length ? novas[Math.floor(this.sorte() * novas.length)]! : todas.reduce((x, y) => (ditas.lastIndexOf(y) < ditas.lastIndexOf(x) ? y : x));
    this.ditas.set(a, [...ditas.slice(-12), i]); return nomeDaFala(a, i);
  }
  private trocou(time: Time): void { if (this.dono !== time) { this.dono = time; this.passes = 0; this.avancou = 0; } }
  /** Falta que dá para bater a gol. */
  private deFrente(m: Partida): boolean { const q = m.parada!; return !q.indireta && Math.hypot(CAMPO.meioX - q.x * m.sentido[q.time], q.z) < 30; }

  private gol(e: Evento, m: Partida): void {
    this.fila = []; if (m.disputa) { this.dizer('converte', 3); return; }
    const t = e.time, meu = m.placar[t], dele = m.placar[t ? 0 : 1], autor = m.atletas[m.autor], contra = !!autor && autor.time !== t; this.dizer('gol', 3, 2, 0.1);
    if (this.times[t]) this.fila.push({ assunto: 'gol', id: doTime(this.times[t]), peso: 2, vale: 9, atraso: 0.4 });
    if (contra) this.dizer('contraGol', 2, 9, 0.5); else if (autor) this.dizer('camisa', 2, 9, 0.5, autor.num - 1);
    const placar: Assunto = meu === dele ? 'empata' : meu > dele ? (meu === 1 ? 'abre' : meu - dele > 1 ? 'amplia' : this.atras === t ? 'vira' : 'frente') : 'desconta'; if (meu !== dele) this.atras = meu > dele ? (t ? 0 : 1) : t;
    const fim = m.metade % 2 === 0 && m.relogio > this.tamanho(m) * ULTIMA_PARTE; this.dizer(fim && meu - dele < 2 ? 'golFim' : placar, 1, 14, 0.5); if (this.cobrou && !contra) this.dizer('golFalta', 1, 14, 0.5);
  }
  private tamanho(m: Partida): number { return m.metade > 2 ? m.duracao / 3 : m.duracao; }
  private intervalo(m: Partida): void { this.fila = []; this.dizer(m.metade === 1 || m.metade === 3 ? 'intervalo' : m.metade === 2 ? 'prorroga' : 'decisao', 3, 4, 0.5); }
  private fim(m: Partida): void {
    this.fila = []; const falta = Math.abs(m.placar[0] - m.placar[1]); this.dizer(m.disputa ? 'campeao' : falta === 0 ? 'fimIgual' : falta > 2 ? 'goleada' : 'fim', 3, 4, 0.6);
  }
  recomecar(): void { this.dizer('volta', 2, 3, 0.4); }
  /** O que acontece sem evento: a bola chega perto da área, o tempo acaba, o silêncio se alonga. */
  private olhar(m: Partida): void {
    if (m.fase !== 'jogo' || m.disputa) return; const p = m.dono;
    if (p && p.x * m.sentido[p.time] > CAMPO.meioX - PERTO && this.avancou <= 0) { this.avancou = 14; this.dizer(m.tempo - this.roubou < 6 ? 'contra' : 'avanca', 1, 0.8); }
    if (!this.avisouReta && m.metade === 2 && m.relogio > this.tamanho(m) * ULTIMA_PARTE) { this.avisouReta = true; this.dizer('reta', 1, 6); }
    if (this.calado > SILENCIO && !this.fila.length) { const [a, b] = m.placar, d = Math.abs(a - b); const sobre = m.relogio > 30 && m.tempo - this.falouPlacar > PLACAR; if (sobre) this.falouPlacar = m.tempo; this.dizer(!sobre ? 'papo' : a + b === 0 ? 'zero' : d === 0 ? 'igual' : d === 1 ? 'curto' : 'folga', 0, 1.5); }
  }
}
