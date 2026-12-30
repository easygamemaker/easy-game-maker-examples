import type { App, Texture } from 'easy-game-maker';
import art from '../data/art.json';
import { castOf, STAGES, type PlaceId } from '../data/stages';
import type { FruitId, ZombieId } from '../sim/tuning';
import { Film, type FilmData } from './film';

type Id = FruitId | ZombieId;
const FILMS = art as unknown as Readonly<Record<Id, FilmData>>;
const picture = (name: string): string => `art/${name}.webp`;

/** Who is on the stage. Only the characters of one stage stay in memory: all of them would not fit in a phone. */
export class Cast {
  private films: ReadonlyMap<Id, Film> = new Map();
  private pictures: ReadonlyMap<string, Texture> = new Map();

  constructor(private readonly app: App) {}

  private get(name: string): Texture {
    const texture = this.pictures.get(name);
    if (!texture) throw new Error(`The picture ${name} is not loaded`);
    return texture;
  }
  film(id: Id): Film {
    const film = this.films.get(id);
    if (!film) throw new Error(`The film of ${id} is not loaded`);
    return film;
  }
  face(id: FruitId): Texture { return this.get(`rosto-${id}`); }
  place(id: PlaceId): Texture { return this.get(`lugar-${id}`); }
  ground(id: PlaceId): Texture { return this.get(`solo-${id}`); }

  /** Gives all the memory back. */
  clear(): void {
    for (const film of this.films.values()) film.release(this.app);
    for (const name of this.pictures.keys()) this.app.renderer.releaseTexture(picture(name));
    this.films = new Map();
    this.pictures = new Map();
  }

  /** Loads what a stage needs and drops what it does not. */
  async prepare(index: number): Promise<void> {
    const { place, stage } = STAGES[index]!;
    const { fruits, zombies } = castOf(stage);
    const ids: readonly Id[] = [...fruits, ...zombies];
    const names = [`lugar-${place}`, `solo-${place}`, ...fruits.map((f) => `rosto-${f}`)];
    for (const [id, film] of this.films) if (!ids.includes(id)) film.release(this.app);
    for (const name of this.pictures.keys()) if (!names.includes(name)) this.app.renderer.releaseTexture(picture(name));
    const kept = new Map([...this.films].filter(([id]) => ids.includes(id)));
    this.films = kept;
    this.pictures = new Map();
    const [films, pictures] = await Promise.all([
      Promise.all(ids.map(async (id) => [id, kept.get(id) ?? await Film.load(this.app, id, FILMS[id])] as const)),
      Promise.all(names.map(async (name) => [name, await this.app.assets.loadImageFromUrl(picture(name))] as const)),
    ]);
    this.films = new Map(films);
    this.pictures = new Map(pictures);
  }
}
