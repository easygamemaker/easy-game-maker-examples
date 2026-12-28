/** Canvas pixels per unit of the stage in 720p. */
const SMALL = 1;
/**
 * Time a picture may take, in ms, of the 16.7 there are. The card saves energy and slows down when it has time to
 * spare, so this does not say how much work it has. An Intel UHD 630 gave 13 to 16 here, and at full speed it took
 * 18 in 1080p (too much for 60 a second) and 12 in 720p.
 */
const BUDGET = 10;
/** Pictures of a scene that go by first (it is still loading), pictures measured, and scenes measured. */
const [SKIP, SEEN, SCENES] = [60, 24, 4] as const;

/** Size of the picture for a card that takes `ms`: the present one, or 720p. */
export const resFor = (ms: number, res: number): number => (ms > BUDGET ? Math.min(res, SMALL) : res);

/** Measures how long the graphics card takes, because a card close to its limit hangs and takes the game with it. */
export class Pace {
  private pictures = 0;
  private scenes = 0;
  private times: readonly number[] = [];

  /** `finish` waits until the card is done with the picture. */
  constructor(private readonly finish: () => void, private readonly now: () => number = () => performance.now()) {}

  /** Call it once per picture, before it is drawn. */
  watch(): void {
    if (this.scenes >= SCENES || this.pictures >= SKIP + SEEN) return;
    this.pictures++;
    // Runs when the frame is over, with the picture already sent to the card.
    if (this.pictures > SKIP) queueMicrotask(() => this.measure());
  }

  /** Time of a picture of the scene that ends, or nothing when there was no time to know. */
  take(): number | null {
    const { times } = this;
    this.pictures = 0;
    this.times = [];
    if (times.length < SEEN) return null;
    this.scenes++;
    return [...times].sort((a, b) => a - b)[SEEN / 2]!;
  }

  private measure(): void {
    const from = this.now();
    this.finish();
    this.times = [...this.times, this.now() - from];
  }
}
