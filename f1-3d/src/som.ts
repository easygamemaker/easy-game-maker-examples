/** Mesa de som: motor sintetizado em sete giros, três rivais próximos, e gravações de pneu, vento, zebra, terra, marcha, batida e público. Hot path: mutates in place for per-frame speed. */
import { FALAS, type Fala } from './regras/falas.ts';
import type { Toque } from './regras/ruidos.ts';
import { BANDAS, giroParaRpm, misturar, sintetizar } from './som/motor.ts';

const CONTINUOS = ['pneu', 'vento', 'zebra', 'terra', 'publico', 'gasolina', 'chuva', 'molhado'] as const, SOLTOS = ['marcha', 'reduz', 'raspa', 'batida', 'solta', 'aperta', 'macaco', 'desce', 'engata', 'trovao'] as const;
type Continuo = (typeof CONTINUOS)[number]; type Solto = (typeof SOLTOS)[number];
export interface Rival { /** Metros até a câmera. */ d: number; /** -1 esquerda, 1 direita. */ lado: number; giro: number; /** m/s de aproximação. */ chega: number }
export interface Quadro { giro: number; gas: number; v: number; escorrega: number; zebra: number; terra: number; /** Chuva no ar e água na pista. */ chuva: number; agua: number; publico: number; gasolina: number; /** O limitador da via dos boxes corta o motor aos trancos. */ limitador: boolean; rivais: readonly Rival[] }
export type Musica = 'menu' | 'corrida' | 'noite' | 'podio';
/** Segundos de cada volta (saída de tools/lacos.mjs) e altura: na corrida ela fica atrás do motor. */
const VOLTA: Readonly<Record<Musica, number>> = { menu: 57.85715, corrida: 58.28571, noite: 58.125, podio: 58.06452 }, ALTURA: Readonly<Record<Musica, number>> = { menu: 0.5, corrida: 0.17, noite: 0.15, podio: 0.5 };
interface Voz { readonly s: AudioBufferSourceNode; readonly g: GainNode }
const VOLUME = 0.8, RIVAIS = 3, BASE = BANDAS[4];

export class Som {
  private ctx: AudioContext | null = null; private geral!: GainNode; private saida!: GainNode; private trilha!: GainNode; private tocando: { nome: Musica; s: AudioBufferSourceNode; g: GainNode } | null = null; private querendo: Musica | null = null; private comMusica = true; private calado = false; private motor!: GainNode; private readonly on: Voz[] = []; private readonly off: Voz[] = [];
  private readonly rivais: (Voz & { p: StereoPannerNode; f: BiquadFilterNode })[] = []; private readonly fundo = new Map<Continuo, GainNode>(); private readonly soltos = new Map<Solto, AudioBuffer>(); private ruido!: AudioBuffer; private quieto = false; private gas = 0; private corte = 0; private falando = 0; private noAr: AudioBufferSourceNode | null = null; private readonly falas = new Map<Fala, AudioBuffer>();
  abrir(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx; this.saida = c.createGain(); this.saida.gain.value = this.quieto ? 0 : VOLUME; this.geral = c.createGain(); this.geral.gain.value = this.calado ? 0 : 1; this.trilha = c.createGain(); this.trilha.gain.value = this.comMusica ? 1 : 0; this.geral.connect(this.saida); this.trilha.connect(this.saida); const teto = c.createDynamicsCompressor(); teto.threshold.value = -12; teto.ratio.value = 5; this.saida.connect(teto).connect(c.destination);
    // Um pouco de corpo grave e menos aspereza no agudo.
    const corpo = c.createBiquadFilter(), macio = c.createBiquadFilter(); corpo.type = 'lowshelf'; corpo.frequency.value = 240; corpo.gain.value = 4; macio.type = 'highshelf'; macio.frequency.value = 5200; macio.gain.value = -6;
    this.motor = c.createGain(); this.motor.gain.value = 0; this.motor.connect(corpo).connect(macio).connect(this.geral); const t = c.currentTime + 0.05;
    for (const rpm of BANDAS) { this.on.push(this.laco(this.buffer(sintetizar(rpm, 1, c.sampleRate)), this.motor, t)); this.off.push(this.laco(this.buffer(sintetizar(rpm, 0, c.sampleRate)), this.motor, t)); }
    const longe = this.on[4]!.s.buffer!;
    for (let i = 0; i < RIVAIS; i++) { const p = c.createStereoPanner(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3000; f.connect(p).connect(this.geral); this.rivais.push({ ...this.laco(longe, f, t + i * 0.11), p, f }); }
    this.ruido = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void this.gravados(); const m = this.querendo; if (m) { this.querendo = null; void this.musica(m); }
  }
  private buffer(x: Float32Array): AudioBuffer { const b = this.ctx!.createBuffer(1, x.length, this.ctx!.sampleRate); b.getChannelData(0).set(x); return b; }
  private laco(b: AudioBuffer, para: AudioNode, t: number): Voz { const s = this.ctx!.createBufferSource(), g = this.ctx!.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(para); s.start(t); return { s, g }; }
  /** As gravações chegam depois; sem elas, o jogo segue só com o motor. */
  private async gravados(): Promise<void> {
    const c = this.ctx!, ler = async (n: string): Promise<AudioBuffer> => { const r = await fetch(`./som/${n}.mp3`); if (!r.ok) throw new Error(`som ${n}: ${r.status}`); return c.decodeAudioData(await r.arrayBuffer()); };
    const r = await Promise.allSettled([...CONTINUOS.map(async (n) => { this.fundo.set(n, this.laco(this.emendar(await ler(n)), this.geral, c.currentTime).g); }), ...SOLTOS.map(async (n) => { this.soltos.set(n, await ler(n)); }), ...(Object.keys(FALAS) as Fala[]).map(async (n) => { this.falas.set(n, await ler(`radio/${n}`)); })]);
    for (const x of r) if (x.status === 'rejected') console.warn(x.reason);
  }
  /** O MP3 deixa silêncio nas pontas: corta e cruza o fim com o começo. */
  private emendar(b: AudioBuffer): AudioBuffer {
    const x = b.getChannelData(0), ponta = Math.floor(b.sampleRate * 0.06), cruza = Math.floor(b.sampleRate * 0.3), n = x.length - ponta * 2 - cruza, r = new Float32Array(n);
    for (let i = 0; i < n; i++) { const k = Math.min(1, i / cruza); r[i] = i < cruza ? x[ponta + i]! * Math.sqrt(k) + x[ponta + n + i]! * Math.sqrt(1 - k) : x[ponta + i]!; } return this.buffer(r);
  }
  passar(q: Quadro): void {
    if (!this.ctx) return; const t = this.ctx.currentTime, rpm = giroParaRpm(q.giro), m = misturar(rpm); this.gas += (q.gas - this.gas) * 0.35; if (this.corte > 0) this.corte--;
    const a = Math.sqrt(0.06 + 0.94 * this.gas), b = Math.sqrt(1 - 0.94 * this.gas) * 0.6;
    BANDAS.forEach((r, i) => { for (const [v, k] of [[this.on[i]!, a], [this.off[i]!, b]] as const) { v.s.playbackRate.setTargetAtTime(rpm / r, t, 0.018); v.g.gain.setTargetAtTime(m[i]! * k, t, 0.02); } });
    this.motor.gain.setTargetAtTime((this.corte > 0 || (q.limitador && t * 13 % 1 < 0.45) ? 0.12 : 0.62 + 0.2 * q.giro) * (t < this.falando ? 0.5 : 1), t, 0.008);
    this.rivais.forEach((v, i) => { const r = q.rivais[i]; if (!r) { v.g.gain.setTargetAtTime(0, t, 0.08); return; } v.s.playbackRate.setTargetAtTime((giroParaRpm(r.giro) / BASE) * (340 / (340 - Math.max(-90, Math.min(90, r.chega)))), t, 0.04); v.g.gain.setTargetAtTime(Math.min(0.55, 3.4 / (r.d + 3)) * Math.max(0, 1 - r.d / 110), t, 0.05); v.p.pan.setTargetAtTime(r.lado * 0.85, t, 0.05); v.f.frequency.setTargetAtTime(900 + 7000 / (1 + r.d * 0.12), t, 0.05); });
    const nivel: Record<Continuo, number> = { pneu: Math.min(0.55, Math.max(0, q.escorrega - 0.12) * 2.2) * (1 - 0.8 * Math.min(1, q.agua * 2)), vento: (q.v / 90) ** 2 * 0.5, zebra: q.zebra * Math.min(1, q.v / 25) * 0.7, terra: q.terra * Math.min(1, q.v / 18) * 0.7, publico: q.publico * 0.35, gasolina: q.gasolina * 0.5, chuva: q.chuva * 0.4, molhado: Math.min(1, q.agua * 1.6) * Math.min(1, q.v / 50) * 0.55 };
    for (const [n, g] of this.fundo) g.gain.setTargetAtTime(nivel[n], t, 0.06);
  }
  trocou(sobe: boolean): void { if (sobe) this.corte = 3; this.tocar(sobe ? 'marcha' : 'reduz', sobe ? 0.42 : 0.3, 0.94 + Math.random() * 0.12); }
  trovejar(): void { this.tocar('trovao', 0.5, 0.85 + Math.random() * 0.25); }
  raspar(): void { this.tocar('raspa', 0.16, 0.85 + Math.random() * 0.3); }
  private tocar(n: Solto, g: number, ritmo = 1): boolean { const b = this.soltos.get(n); if (!this.ctx || !b) return false; const s = this.ctx.createBufferSource(), v = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = ritmo; v.gain.value = g; s.connect(v).connect(this.geral); s.start(); return true; }
  /** Um som do serviço, com lado, atraso e tom. */
  servico(r: Toque): void { const b = this.soltos.get(r.som), c = this.ctx; if (!c || !b) return; const s = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = r.tom; v.gain.value = r.som === 'solta' || r.som === 'aperta' ? 0.42 : 0.7; p.pan.value = r.lado; s.connect(v).connect(p).connect(this.geral); s.start(c.currentTime + r.atraso); }
  /** Segundos da fala; sem o arquivo, o tempo de ler a legenda. */
  dura(f: Fala): number { return this.falas.get(f)?.duration ?? 0.6 + FALAS[f].length * 0.055; }
  /** Rádio do engenheiro: corta a fala anterior, e o motor abaixa enquanto ele fala. */
  radio(f: Fala): void { const b = this.falas.get(f), c = this.ctx; if (!c || !b) return; this.noAr?.stop(); const s = c.createBufferSource(), v = c.createGain(); s.buffer = b; v.gain.value = 1.15; s.connect(v).connect(this.geral); s.start(); this.noAr = s; this.falando = c.currentTime + b.duration; }
  bip(freq: number, seg: number, g = 0.25): void { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), v = c.createGain(); o.frequency.value = freq; v.gain.setValueAtTime(g, c.currentTime); v.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seg); o.connect(v).connect(this.geral); o.start(); o.stop(c.currentTime + seg); }
  /** Batida forte usa a gravação; toque leve é um baque de ruído filtrado. */
  pancada(f: number, freq = 260): void {
    if (!this.ctx) return; if (f > 0.35 && freq < 500 && this.tocar('batida', Math.min(1, f), 0.9 + Math.random() * 0.2)) return;
    const c = this.ctx, s = c.createBufferSource(), k = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.ruido; k.type = 'lowpass'; k.frequency.value = freq; v.gain.setValueAtTime(Math.max(0.01, Math.min(1, f)), c.currentTime); v.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.28); s.connect(k).connect(v).connect(this.geral); s.start(); s.stop(c.currentTime + 0.3);
  }
  /** Uma trilha por vez, em volta sem fim. O arquivo tem sobra nas pontas, e a volta tem o tamanho exato dos compassos. */
  async musica(n: Musica): Promise<void> {
    if (this.querendo === n) return; this.querendo = n; const c = this.ctx; if (!c) return;
    try {
      const r = await fetch(`./som/musica-${n}.mp3`); if (!r.ok) throw new Error(`música ${n}: ${r.status}`); const b = await c.decodeAudioData(await r.arrayBuffer()); if (this.querendo !== n) return;
      const t = c.currentTime, velha = this.tocando, s = c.createBufferSource(), g = c.createGain(); if (velha) { velha.g.gain.setTargetAtTime(0, t, 0.35); velha.s.stop(t + 2); }
      s.buffer = b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + VOLTA[n]; g.gain.value = 0; g.gain.setTargetAtTime(ALTURA[n], t, 0.5); s.connect(g).connect(this.trilha); s.start(t, 0.12); this.tocando = { nome: n, s, g };
    } catch (e) { console.warn(e); if (this.querendo === n) this.querendo = null; }
  }
  ligarMusica(sim: boolean): void { this.comMusica = sim; if (this.ctx) this.trilha.gain.setTargetAtTime(sim ? 1 : 0, this.ctx.currentTime, 0.1); }
  /** Cala a corrida e deixa a música, nas telas. */
  calar(sim: boolean): void { this.calado = sim; if (!this.ctx) return; this.geral.gain.setTargetAtTime(sim ? 0 : 1, this.ctx.currentTime, 0.06); void this.ctx.resume(); }
  /** Para tudo, na pausa e com a página escondida. */
  dormir(sim: boolean): void { if (this.ctx) { if (sim) void this.ctx.suspend(); else void this.ctx.resume(); } }
  mudo(sim: boolean): void { this.quieto = sim; if (this.ctx) this.saida.gain.value = sim ? 0 : VOLUME; }
}
