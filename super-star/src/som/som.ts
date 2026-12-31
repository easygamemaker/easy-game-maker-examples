/** Os sons do jogo: gravações da torcida, da bola, do apito e do narrador. Enquanto uma gravação não chega, vale o som feito na hora. */
import type { Game } from 'easy-game-maker/3d';
import { limitar } from '../jogo/campo.ts';
import { doTime, TODAS } from './falas.ts';

/** Volume geral: o motor nasce baixo, para sons sintéticos. */
const GERAL = 0.8, SINTETICO = 0.44;
/** nome do jogo: gravações que se revezam, volume e variação de tom. */
const GRAVADOS: Record<string, { de: readonly string[]; ganho: number; varia?: number }> = {
  chute: { de: ['chute-2', 'chute-3', 'chute-1'], ganho: 0.9, varia: 0.06 }, toque: { de: ['passe-1', 'passe-2'], ganho: 0.5, varia: 0.1 }, trave: { de: ['trave-2', 'trave-1'], ganho: 0.9 }, rede: { de: ['rede-1', 'rede-2'], ganho: 0.8, varia: 0.05 },
  luva: { de: ['luva-1', 'luva-2'], ganho: 0.8, varia: 0.05 }, apito: { de: ['apito-1'], ganho: 0.42 }, apitoFim: { de: ['apitofim-1'], ganho: 0.6 }, gol: { de: ['gol-1', 'gol-2'], ganho: 1 }, uuh: { de: ['uuh-1', 'uuh-2'], ganho: 0.65 }, vaia: { de: ['vaia-1'], ganho: 0.5 },
};
/** Ambientes que se emendam: cada cópia entra enquanto a anterior sai. Segundos entre uma e outra. */
const LACOS = { ambiente: { de: ['ambiente-1', 'ambiente-2'], cada: 10.7 }, chuva: { de: ['chuva-1'], cada: 4.7 } } as const, BATUQUE = ['batuque-1', 'batuque-2'] as const;
const LOTE = 10;
/** As falas têm nomes próprios no motor: "gol-1" é também um grito da torcida. */
const VOZ = 'voz-', daVoz = (id: string): readonly [string, string] => [VOZ + id, `./som/voz/${id}.mp3`];
type Fonte = { stop?: () => void } | undefined;

export interface Som {
  tocar(nome: string, forca?: number, lado?: number): void; ambiente(animo: number, chove: boolean): void;
  falar(id: string, corta: boolean): void; calarVoz(): void; carregar(): Promise<void>;
  /** O nome falado só dos times em campo: os outros cem ficariam na memória à toa. */ trazerTimes(ids: readonly string[]): Promise<void>;
}
export function criarSom(game: Game): Som {
  const a = game.audio, tem = new Set<string>(), vez = new Map<string, number>(); a.volume = GERAL;
  const nota = (o: Parameters<typeof a.tone>[0] & object): void => { a.tone({ ...o, gain: (o.gain ?? 0.3) * SINTETICO }); }, chiado = (o: Parameters<typeof a.noise>[0] & object): void => { a.noise({ ...o, gain: (o.gain ?? 0.3) * SINTETICO }); };
  const apito = (t: number, atraso = 0): void => { for (const f of [2750, 2890]) nota({ frequency: f, type: 'square', duration: t, gain: 0.05, delay: atraso, attack: 0.02 }); };
  const reserva: Record<string, (f: number) => void> = {
    chute: (f) => { nota({ frequency: 130, type: 'sine', slide: -70, duration: 0.12, gain: 0.25 + 0.5 * f }); chiado({ duration: 0.05, gain: 0.1 + 0.25 * f, frequency: 1500 }); }, toque: (f) => nota({ frequency: 165, type: 'sine', slide: -60, duration: 0.06, gain: 0.08 + 0.12 * f }),
    trave: () => { for (const f of [410, 988, 1630]) nota({ frequency: f, type: 'triangle', duration: 0.5, gain: 0.13 }); }, rede: () => chiado({ duration: 0.28, gain: 0.22, frequency: 2600, type: 'bandpass', sweep: -1500 }), luva: () => chiado({ duration: 0.07, gain: 0.35, frequency: 700 }), corpo: () => chiado({ duration: 0.12, gain: 0.35, frequency: 320 }),
    apito: () => apito(0.35), apitoFim: () => { apito(0.35); apito(0.35, 0.5); apito(0.9, 1); }, gol: () => chiado({ duration: 4.2, gain: 0.5, frequency: 900, type: 'bandpass', Q: 0.6, sweep: -350 }), uuh: () => chiado({ duration: 1.3, gain: 0.26, frequency: 620, type: 'bandpass', Q: 1.4, sweep: -260 }),
  };
  /** A próxima da lista que já chegou. */
  const proxima = (nome: string, de: readonly string[]): string | null => { const l = de.filter((n) => tem.has(n)); if (!l.length) return null; const i = vez.get(nome) ?? 0; vez.set(nome, i + 1); return l[i % l.length]!; };
  const trazer = async (l: readonly (readonly [string, string])[]): Promise<void> => { for (let i = 0; i < l.length; i += LOTE) { const parte = l.slice(i, i + LOTE), faltou = new Set(await a.load(Object.fromEntries(parte))); for (const [n] of parte) if (!faltou.has(n)) tem.add(n); } };
  const proximo = { ambiente: 0, chuva: 0, batuque: 0 }; let voz: Fonte;
  return {
    tocar(nome, forca = 1, lado = 0) {
      const g = GRAVADOS[nome], n = g && proxima(nome, g.de); if (!g || !n) { reserva[nome]?.(forca); return; }
      a.play(n, { gain: g.ganho * (nome === 'chute' || nome === 'toque' ? 0.3 + 0.7 * limitar(forca, 0, 1) : 1), vary: g.varia ?? 0, pan: limitar(lado, -0.7, 0.7) });
    },
    /** O tempo aqui é o do relógio, não o do jogo: as cópias já soltas seguem tocando numa pausa. */
    ambiente(animo, chove) {
      const t = performance.now() / 1000;
      if (t > proximo.ambiente) { const n = proxima('ambiente', LACOS.ambiente.de); proximo.ambiente = t + (n ? LACOS.ambiente.cada : 1); if (n) a.play(n, { gain: 0.3 + 0.14 * animo }); else chiado({ duration: 3, gain: 0.08, frequency: 520, type: 'bandpass', Q: 0.5 }); }
      if (chove && t > proximo.chuva) { const n = proxima('chuva', LACOS.chuva.de); proximo.chuva = t + (n ? LACOS.chuva.cada : 1); if (n) a.play(n, { gain: 0.4 }); }
      if (!proximo.batuque) proximo.batuque = t + 9; else if (t > proximo.batuque) { const n = proxima('batuque', BATUQUE); proximo.batuque = t + 16 + Math.random() * 16; if (n) a.play(n, { gain: 0.2 + 0.1 * animo, pan: Math.random() < 0.5 ? -0.45 : 0.45, cutoff: 5200 }); }
    },
    falar(id, corta) { if (corta) this.calarVoz(); if (tem.has(VOZ + id)) voz = a.play(VOZ + id, { gain: 1.05 }) as Fonte; },
    calarVoz() { try { voz?.stop?.(); } catch { /* já tinha acabado */ } voz = undefined; },
    async trazerTimes(ids) { await trazer(ids.filter((i) => i && !tem.has(VOZ + doTime(i))).map((i) => daVoz(doTime(i)))); },
    /** Primeiro os sons do lance, depois as falas: nada disso segura o começo do jogo. */
    async carregar() { const nomes = [...new Set([...Object.values(GRAVADOS).flatMap((g) => g.de), ...LACOS.ambiente.de, ...LACOS.chuva.de, ...BATUQUE])]; await trazer(nomes.map((n) => [n, `./som/${n}.mp3`] as const)); await trazer(TODAS.filter(({ id }) => !id.startsWith(doTime(''))).map(({ id }) => daVoz(id))); },
  };
}
