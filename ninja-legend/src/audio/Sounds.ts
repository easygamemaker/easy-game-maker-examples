import type { App } from 'easy-game-maker';
import type { Place } from '../data/stages';
import { LEVELS, type Options } from '../save';
import type { GameEvent, World } from '../sim/world';

const EFFECTS = [
  'slash_1', 'slash_2', 'kill_1', 'kill_2', 'blocked', 'deflect', 'shot', 'glass', 'door', 'kick', 'suspicious', 'alert',
  'death', 'rewind', 'pickup', 'throw', 'hook', 'jump', 'land', 'step_1', 'step_2', 'roll', 'swing', 'bomb', 'hide',
  'switch', 'focus', 'win', 'stick', 'ui_move', 'ui_ok',
  'vanish', 'draw', 'wound',
  'finale_blow', 'finale_back', 'finale_fall',
] as const;
const TRACKS = [
  'rain', 'music_stealth', 'music_alarm', 'music_title', 'market', 'music_market', 'music_market_alarm',
  'subway', 'music_subway', 'music_subway_alarm', 'tower', 'music_tower', 'music_tower_alarm',
  'summit', 'music_boss', 'music_boss_alarm', 'music_ending',
] as const;
export type SoundName = (typeof EFFECTS)[number] | (typeof TRACKS)[number];

/** Event -> sounds to pick from, and how loud. Events that are not here are silent. */
const CUES: Readonly<Partial<Record<GameEvent['kind'], readonly [readonly SoundName[], number]>>> = {
  slash: [['slash_1', 'slash_2'], 0.7], kill: [['kill_1', 'kill_2'], 1], blocked: [['blocked'], 0.9],
  deflect: [['deflect'], 1], shot: [['shot'], 0.8], glass: [['glass'], 0.8], door: [['door'], 0.6], kick: [['kick'], 0.9],
  suspicious: [['suspicious'], 0.6], alert: [['alert'], 0.9], death: [['death'], 1], pickup: [['pickup'], 0.8],
  throw: [['throw'], 0.7], hook: [['hook'], 0.7], switch: [['switch'], 0.8], hide: [['hide'], 0.6], jump: [['jump'], 0.35],
  land: [['land'], 0.4], swing: [['swing'], 0.7], bomb: [['bomb'], 0.8], stick: [['stick'], 0.7],
  wound: [['wound'], 1], vanish: [['vanish'], 0.8], appear: [['vanish'], 0.6], draw: [['draw'], 0.9], parry: [['deflect'], 1],
};
type Track = (typeof TRACKS)[number];
/** What is heard in each place: all the time, unseen and hunted. */
const PLACES: Readonly<Record<Place, { readonly ambience: Track; readonly calm: Track; readonly alarm: Track }>> = {
  rooftops: { ambience: 'rain', calm: 'music_stealth', alarm: 'music_alarm' },
  market: { ambience: 'market', calm: 'music_market', alarm: 'music_market_alarm' },
  subway: { ambience: 'subway', calm: 'music_subway', alarm: 'music_subway_alarm' },
  tower: { ambience: 'tower', calm: 'music_tower', alarm: 'music_tower_alarm' },
  summit: { ambience: 'summit', calm: 'music_boss', alarm: 'music_boss_alarm' },
};
const PITCH = [0.94, 1.07] as const;
/** What is left of the music and of the place under the last blow. */
const HUSH = 0.06;
/** Distance, in pixels, at which a sound is all on one side. */
const PAN_WIDTH = 900;

export class Sounds {
  private track: SoundName | null = null;
  private place: Place = 'rooftops';
  private ambience: Track | null = null;
  private readonly asked = new Set<SoundName>();
  private focusing = false;

  private music = 0.5;
  private effects = 1.25;
  private hushed = false;

  constructor(private readonly app: App) {}

  /** Levels chosen by the player. */
  setLevels(o: Options): void {
    this.music = (o.music / LEVELS) * 0.72;
    this.app.audio.bus('music').volume = this.music;
    this.effects = (o.effects / LEVELS) * 1.25;
    this.app.audio.bus('sfx').volume = this.effects;
    this.app.audio.setChannelVolume('ambience', this.effects);
  }

  /** Loads in the background: the game starts at once and sounds join as they arrive. */
  async load(): Promise<void> {
    await this.fetchAll([...EFFECTS, 'music_title', ...Object.values(PLACES[this.place])]);
  }

  /** Sounds of a place are only fetched when someone goes there: decoded music takes a lot of memory. */
  private async fetchAll(names: readonly SoundName[]): Promise<void> {
    const missing = names.filter((name) => !this.asked.has(name));
    for (const name of missing) this.asked.add(name);
    const results = await Promise.allSettled(missing.map(async (name) => {
      const response = await fetch(`audio/${name}.mp3`);
      if (!response.ok) throw new Error(`audio/${name}.mp3: HTTP ${response.status}`);
      await this.app.audio.loadBuffer(name, await response.arrayBuffer());
    }));
    results.forEach((r, i) => { if (r.status === 'rejected') this.asked.delete(missing[i]!); });
    this.surround();
    // One lost sound must not silence the others.
    for (const r of results) if (r.status === 'rejected') console.error('A sound could not load', r.reason);
  }

  /** Goes to a place: its ambience and its music start as soon as they are loaded. */
  enter(place: Place): void {
    this.place = place;
    this.surround();
    this.fetchAll(Object.values(PLACES[place])).catch((error: unknown) => console.error('The sounds of the place could not load', error));
  }

  /** Fetches the music of the ending, which plays as soon as someone asks for it. */
  prepareEnding(): void {
    this.fetchAll(['music_ending']).catch((error: unknown) => console.error('The music of the ending could not load', error));
  }

  private surround(): void {
    const { ambience } = PLACES[this.place];
    if (ambience === this.ambience) return;
    // A channel plays each key by itself, so the old place has to be told to stop.
    if (this.ambience) this.app.audio.channel('ambience').stop(this.ambience);
    this.ambience = null;
    if (!this.app.audio.hasBuffer(ambience)) return;
    this.app.audio.playOnChannel('ambience', ambience, { loop: true, volume: 0.4 });
    this.ambience = ambience;
  }

  play(name: SoundName, volume = 1, pan = 0): void {
    if (this.app.audio.hasBuffer(name)) this.app.audio.sfx.play(name, { volume, pan, pitch: PITCH, maxVoices: 4 });
  }

  event(e: GameEvent, w: World): void {
    const cue = CUES[e.kind];
    if (!cue) return;
    const [names, volume] = cue;
    const pan = Math.max(-0.8, Math.min(0.8, (e.x - w.player.body.x) / PAN_WIDTH));
    this.play(names[Math.floor(Math.random() * names.length)]!, volume, pan);
  }

  /** Changes the music, as soon as it is loaded. */
  theme(wanted: Track): void {
    if (wanted === this.track || !this.app.audio.hasBuffer(wanted)) return;
    this.app.audio.music.play(wanted, { loop: true, crossfade: wanted === PLACES[this.place].alarm ? 0.25 : 2 });
    this.track = wanted;
  }

  /** Full music again, for who leaves a room in slow time. */
  calm(): void {
    this.focusing = false;
    this.app.audio.bus('music').fade(this.music, 0.2);
  }

  /** Everything goes quiet around the last blow of a stage, and comes back with the colours. */
  finale(part: 'blow' | 'back' | 'fall' | 'end'): void {
    const { audio } = this.app;
    if (part === 'blow' || part === 'back' || part === 'fall') this.play(`finale_${part}`, 1);
    if (part === 'fall') return;
    const quiet = part === 'blow';
    if (part === 'end' && !this.hushed) return;
    this.hushed = quiet;
    audio.bus('music').fade(this.music * (quiet ? HUSH : 1), quiet ? 0.04 : 0.9);
    audio.setChannelVolume('ambience', this.effects * (quiet ? HUSH : 1));
  }

  /** Follows the state of the room: music of the alarm, and everything lower while time is slow. */
  sync(w: World): void {
    const { calm, alarm } = PLACES[this.place];
    this.theme(w.alarm > 0 ? alarm : calm);
    if (this.hushed || w.focusing === this.focusing) return;
    this.focusing = w.focusing;
    if (w.focusing) this.play('focus', 0.8);
    this.app.audio.bus('music').fade(this.music * (w.focusing ? 0.36 : 1), 0.2);
  }
}
