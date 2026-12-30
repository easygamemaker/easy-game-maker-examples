import type { App } from 'easy-game-maker';

const NAMES = [
  'puxar', 'soltar', 'pancada', 'estouro', 'quique', 'poder', 'zumbi_1', 'zumbi_2', 'zumbi_ai', 'derreter', 'ataque', 'carregar',
  'golpe', 'vitoria', 'derrota', 'estrela', 'pronto', 'ja', 'ui_ok', 'musica_titulo', 'musica_italia', 'musica_rio', 'musica_franca', 'musica_novayork', 'musica_favela', 'musica_saofrancisco', 'musica_fabrica',
  'vento', 'canhao', 'anel', 'folha', 'botao', 'cuspe', 'explosao',
] as const;
export type SoundName = (typeof NAMES)[number];
export type Track = Extract<SoundName, `musica_${string}`>;

const MUSIC = 0.6;
/** What is left of the music under the last blow and under the result. */
const HUSH = 0.12;
const PITCH = [0.94, 1.07] as const;

export class Sounds {
  private wanted: Track | null = null;
  private track: Track | null = null;
  constructor(private readonly app: App) { app.audio.bus('music').volume = MUSIC; }

  /** Loads in the background: the game starts at once and sounds join as they arrive. */
  async load(): Promise<void> {
    const results = await Promise.allSettled(NAMES.map(async (name) => {
      const response = await fetch(`audio/${name}.mp3`);
      if (!response.ok) throw new Error(`audio/${name}.mp3: HTTP ${response.status}`);
      await this.app.audio.loadBuffer(name, await response.arrayBuffer());
      if (this.wanted === name) this.music(name);
    }));
    for (const r of results) if (r.status === 'rejected') console.error('A sound could not load', r.reason);
  }

  mute(muted: boolean): void { for (const bus of ['music', 'sfx'] as const) this.app.audio.bus(bus).muted = muted; }

  play(name: SoundName, volume = 1): void {
    if (this.app.audio.hasBuffer(name)) this.app.audio.sfx.play(name, { volume, pitch: PITCH, maxVoices: 4 });
  }

  /** Changes the music, now or as soon as it is loaded. */
  music(name: Track): void {
    this.wanted = name;
    this.hush(false);
    if (this.track === name || !this.app.audio.hasBuffer(name)) return;
    this.app.audio.music.play(name, { loop: true, crossfade: 0.8 });
    this.track = name;
  }

  /** No music at all, for a film that has its own. */
  silence(): void { this.wanted = this.track = null; this.app.audio.music.stop({ fade: 0.4 }); }

  hush(on: boolean): void { this.app.audio.bus('music').fade(MUSIC * (on ? HUSH : 1), on ? 0.08 : 0.8); }
}
